/**
 * Server entry point kept at root so `node server.js` continues to work.
 * Hardens path traversal, adds rate limiting, payload caps, anti-cheat checks,
 * security headers, and atomic JSON file persistence.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'server', 'data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboards.json');
const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_GAMES = new Set(['brick-breaker', 'galaxy-defender', 'cyber-snake']);
const MAX_PLAUSIBLE_SCORE = {
  'brick-breaker': 2_000_000,
  'galaxy-defender': 3_000_000,
  'cyber-snake': 500_000
};

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

const SEED_LEADERBOARDS = {
  'brick-breaker': [
    { rank: 1, username: 'BrickMasterX', score: 48500, stage: 5, date: '2026-09-04' },
    { rank: 2, username: 'LaserPaddle', score: 39200, stage: 4, date: '2026-09-03' },
    { rank: 3, username: 'HyperBall99', score: 32100, stage: 4, date: '2026-09-02' },
    { rank: 4, username: 'NeonSmash', score: 26800, stage: 3, date: '2026-09-01' },
    { rank: 5, username: 'QuantumBreak', score: 21400, stage: 2, date: '2026-08-31' }
  ],
  'galaxy-defender': [
    { rank: 1, username: 'NovaAce', score: 58900, wave: 8, date: '2026-09-04' },
    { rank: 2, username: 'GalagaKing', score: 46700, wave: 6, date: '2026-09-03' },
    { rank: 3, username: 'VoidHunter', score: 38400, wave: 5, date: '2026-09-02' },
    { rank: 4, username: 'StarDefender', score: 29800, wave: 4, date: '2026-09-01' },
    { rank: 5, username: 'UfoSlayer', score: 22100, wave: 3, date: '2026-08-30' }
  ],
  'cyber-snake': [
    { rank: 1, username: 'RewindMaster', score: 18500, length: 74, date: '2026-09-04' },
    { rank: 2, username: 'NeonViper', score: 15200, length: 62, date: '2026-09-03' },
    { rank: 3, username: 'CyberCobra', score: 12800, length: 51, date: '2026-09-02' },
    { rank: 4, username: 'GoldOrbHunter', score: 9600, length: 42, date: '2026-09-01' },
    { rank: 5, username: 'GridRunner', score: 7400, length: 34, date: '2026-08-29' }
  ]
};

function loadLeaderboards() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Fall back to seed data if file is corrupted.
  }
  return JSON.parse(JSON.stringify(SEED_LEADERBOARDS));
}

function persistLeaderboards(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

const leaderboards = loadLeaderboards();
const rateBuckets = new Map();

function isRateLimited(ip, limit = 60, windowMs = 60_000) {
  const now = Date.now();
  const hits = (rateBuckets.get(ip) || []).filter(ts => now - ts < windowMs);
  hits.push(now);
  rateBuckets.set(ip, hits);
  return hits.length > limit;
}

export function sanitizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24);
}

export function resolveSafeStaticPath(urlPath, rootDir = __dirname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  // Block hidden files (.git, .env), server source, and traversal escapes.
  if (relative.startsWith('.') || relative.startsWith('server/') || relative === 'server.js') {
    return null;
  }
  const resolved = path.resolve(rootDir, relative);
  const rootResolved = path.resolve(rootDir);
  if (!resolved.startsWith(rootResolved + path.sep) && resolved !== rootResolved) {
    return null;
  }
  return resolved;
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=UTF-8' });
  res.end(JSON.stringify(payload));
}

function applySecurityHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'"
  );
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

export function createArcadeServer() {
  return http.createServer(async (req, res) => {
    applySecurityHeaders(res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const clientIp = req.socket?.remoteAddress || 'unknown';
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    if (pathname.startsWith('/api/')) {
      if (isRateLimited(clientIp, req.method === 'POST' ? 20 : 120)) {
        sendJson(res, 429, { success: false, error: 'Too many requests' });
        return;
      }
    }

    if (pathname === '/api/leaderboard') {
      const gameId = parsedUrl.searchParams.get('gameId') || 'brick-breaker';
      if (!ALLOWED_GAMES.has(gameId)) {
        sendJson(res, 400, { success: false, error: 'Unknown gameId' });
        return;
      }

      if (req.method === 'GET') {
        const limit = Math.max(1, Math.min(50, Number(parsedUrl.searchParams.get('limit')) || 25));
        sendJson(res, 200, {
          success: true,
          gameId,
          leaderboard: (leaderboards[gameId] || []).slice(0, limit)
        });
        return;
      }

      if (req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const username = sanitizeUsername(body?.username);
          const score = Number(body?.score);
          const cap = MAX_PLAUSIBLE_SCORE[gameId];
          if (!username || !Number.isFinite(score) || score < 0 || score > cap) {
            sendJson(res, 400, { success: false, error: 'Invalid leaderboard submission' });
            return;
          }

          const entry = {
            rank: 0,
            username,
            score: Math.round(score),
            date: new Date().toISOString().split('T')[0]
          };
          if (!Array.isArray(leaderboards[gameId])) leaderboards[gameId] = [];
          leaderboards[gameId].push(entry);
          leaderboards[gameId].sort((a, b) => b.score - a.score);
          leaderboards[gameId] = leaderboards[gameId].slice(0, 50);
          leaderboards[gameId].forEach((item, idx) => { item.rank = idx + 1; });

          persistLeaderboards(leaderboards);
          sendJson(res, 201, { success: true, rank: entry.rank, leaderboard: leaderboards[gameId] });
        } catch (err) {
          const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
          sendJson(res, status, { success: false, error: err.message });
        }
        return;
      }

      sendJson(res, 405, { success: false, error: 'Method not allowed' });
      return;
    }

    if (pathname === '/api/health') {
      sendJson(res, 200, {
        status: 'online',
        platform: 'Nexus Arcade v2.0',
        games: [...ALLOWED_GAMES],
        time: new Date().toISOString()
      });
      return;
    }

    const filePath = resolveSafeStaticPath(pathname, __dirname);
    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end('403 Forbidden');
      return;
    }

    const extname = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
      if (error) {
        if (error.code === 'ENOENT' && !extname) {
          fs.readFile(path.join(__dirname, 'index.html'), (err2, fallback) => {
            if (err2) {
              res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
              res.end('404 Not Found');
            } else {
              res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
              res.end(fallback);
            }
          });
          return;
        }
        res.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end(error.code === 'ENOENT' ? '404 Not Found' : 'Internal Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const server = createArcadeServer();
  server.listen(PORT, () => {
    console.log(`Nexus Arcade v2.0 listening on http://localhost:${PORT}`);
  });
}
