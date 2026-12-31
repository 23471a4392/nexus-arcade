/**
 * Client-side analytics over completed run history: per-game summaries,
 * linear improvement slope, score histograms, and CSV-injection-safe export.
 */

import { ACTIVE_GAMES } from './storage.js';

export function computeMedian(values) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function computeLinearSlope(values) {
  const n = Array.isArray(values) ? values.length : 0;
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    const y = Number(values[i]) || 0;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return Math.round(((n * sumXY - sumX * sumY) / denom) * 100) / 100;
}

export function buildScoreHistogram(scores, bucketCount = 5) {
  if (!Array.isArray(scores) || scores.length === 0) return [];
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  if (min === max) return [{ min, max, count: scores.length }];
  const bins = Math.max(2, bucketCount);
  const width = (max - min) / bins;
  const out = Array.from({ length: bins }, (_, idx) => ({
    min: Math.round(min + idx * width),
    max: Math.round(min + (idx + 1) * width),
    count: 0
  }));
  for (const s of scores) {
    const idx = Math.min(bins - 1, Math.floor((s - min) / width));
    out[idx].count++;
  }
  return out;
}

export function summarizeRuns(runs = [], gameId = null) {
  const filtered = gameId ? runs.filter(r => r && r.gameId === gameId) : runs.filter(Boolean);
  if (filtered.length === 0) {
    return {
      gameId: gameId || 'all',
      count: 0,
      wins: 0,
      winRate: 0,
      bestScore: 0,
      avgScore: 0,
      medianScore: 0,
      totalTimeSec: 0,
      avgCombo: 0,
      trendSlope: 0,
      histogram: []
    };
  }
  const scores = filtered.map(r => Number(r.score) || 0);
  const chronological = [...filtered].reverse().map(r => Number(r.score) || 0);
  const wins = filtered.filter(r => r.victory).length;
  const totalTimeSec = filtered.reduce((sum, r) => sum + (Number(r.elapsedSec) || 0), 0);
  const avgCombo = filtered.reduce((sum, r) => sum + (Number(r.maxCombo) || 0), 0) / filtered.length;

  return {
    gameId: gameId || 'all',
    count: filtered.length,
    wins,
    winRate: Math.round((wins / filtered.length) * 100),
    bestScore: Math.max(...scores),
    avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    medianScore: Math.round(computeMedian(scores)),
    totalTimeSec: Math.round(totalTimeSec * 10) / 10,
    avgCombo: Math.round(avgCombo * 10) / 10,
    trendSlope: computeLinearSlope(chronological),
    histogram: buildScoreHistogram(scores, 5)
  };
}

export function buildPlatformReport(profile) {
  const runs = Array.isArray(profile?.recentRuns) ? profile.recentRuns : [];
  const byGame = {};
  for (const gameId of ACTIVE_GAMES) {
    byGame[gameId] = summarizeRuns(runs, gameId);
  }
  return {
    generatedAt: new Date().toISOString(),
    username: profile?.username || 'CyberPilot',
    level: profile?.level || 1,
    overall: summarizeRuns(runs),
    byGame
  };
}

/** Guards cells starting with =, +, -, @, tab, or CR against spreadsheet formula injection. */
export function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRunsToCSV(runs = []) {
  const headers = ['playedAt', 'gameId', 'score', 'level', 'maxCombo', 'elapsedSec', 'victory'];
  const lines = [headers.join(',')];
  for (const r of runs) {
    lines.push(headers.map(h => escapeCsvCell(r?.[h] ?? '')).join(','));
  }
  return lines.join('\n');
}
