import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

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

// In-memory simulated cloud leaderboard storage for live multi-user feel
const cloudLeaderboards = {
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

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  if (pathname.startsWith('/api/leaderboard')) {
    const gameId = parsedUrl.searchParams.get('gameId') || 'brick-breaker';
    if (req.method === 'GET') {
      const board = cloudLeaderboards[gameId] || [];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, gameId, leaderboard: board }));
      return;
    } else if (req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        try {
          const entry = JSON.parse(body);
          if (!cloudLeaderboards[gameId]) cloudLeaderboards[gameId] = [];
          entry.date = new Date().toISOString().split('T')[0];
          cloudLeaderboards[gameId].push(entry);
          cloudLeaderboards[gameId].sort((a, b) => b.score - a.score);
          cloudLeaderboards[gameId].forEach((item, idx) => { item.rank = idx + 1; });
          if (cloudLeaderboards[gameId].length > 50) {
            cloudLeaderboards[gameId] = cloudLeaderboards[gameId].slice(0, 50);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, rank: entry.rank, leaderboard: cloudLeaderboards[gameId] }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Invalid payload' }));
        }
      });
      return;
    }
  }

  if (pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'online', platform: 'Nexus Arcade v1.0', time: new Date().toISOString() }));
    return;
  }

  // Static File Serving
  let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);
  const extname = String(path.extname(filePath)).toLowerCase();
  const contentType = MIME_TYPES[extname] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        if (!extname) {
          fs.readFile(path.join(__dirname, 'index.html'), (err2, fallbackContent) => {
            if (err2) {
              res.writeHead(404, { 'Content-Type': 'text/plain' });
              res.end('404 Not Found');
            } else {
              res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
              res.end(fallbackContent, 'utf-8');
            }
          });
          return;
        }
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${error.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`⚡ Nexus Arcade Server active on http://localhost:${PORT}`);
});
