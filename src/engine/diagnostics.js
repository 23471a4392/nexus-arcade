/**
 * Frame-time profiler, spike detector, and optional Canvas2D FPS/budget HUD.
 */

import { RollingWindow } from './fixed-math.js';

export class FrameDiagnostics {
  constructor(options = {}) {
    this.window = new RollingWindow(options.sampleSize ?? 120);
    this.enabled = Boolean(options.enabled);
    this.spikeThresholdMs = options.spikeThresholdMs ?? 28;
    this.spikeCount = 0;
    this.lastFrameMs = 16.67;
    this.lastSampleAt = 0;
  }

  beginFrame(nowMs = null) {
    this.lastSampleAt = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
  }

  endFrame(nowMs = null) {
    const end = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const deltaMs = Math.max(0.1, end - this.lastSampleAt);
    this.recordFrameTime(deltaMs);
    return deltaMs;
  }

  recordFrameTime(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    this.lastFrameMs = frameMs;
    this.window.push(frameMs);
    if (frameMs > this.spikeThresholdMs) this.spikeCount++;
  }

  getSummary() {
    const avgMs = this.window.mean || 16.67;
    const p95Ms = this.window.percentile(95) || avgMs;
    const fps = avgMs > 0 ? Math.min(240, 1000 / avgMs) : 0;
    const budgetPct = (avgMs / 16.67) * 100;
    return {
      fps: Math.round(fps * 10) / 10,
      avgFrameMs: Math.round(avgMs * 100) / 100,
      p95FrameMs: Math.round(p95Ms * 100) / 100,
      minFrameMs: Math.round(this.window.min * 100) / 100,
      maxFrameMs: Math.round(this.window.max * 100) / 100,
      budgetPct: Math.round(budgetPct),
      spikes: this.spikeCount,
      samples: this.window.values.length
    };
  }

  drawOverlay(ctx, x = 12, y = 58) {
    if (!this.enabled || !ctx) return;
    const stats = this.getSummary();
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
    ctx.fillRect(x, y, 168, 54);
    ctx.strokeStyle = stats.fps >= 55 ? '#39ff14' : stats.fps >= 35 ? '#facc15' : '#ff3b30';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, 167, 53);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`FPS: ${stats.fps} (${stats.avgFrameMs}ms)`, x + 8, y + 16);
    ctx.fillText(`P95: ${stats.p95FrameMs}ms  SPK: ${stats.spikes}`, x + 8, y + 32);
    ctx.fillText(`BUDGET: ${stats.budgetPct}%`, x + 8, y + 46);
    ctx.restore();
  }

  reset() {
    this.window.clear();
    this.spikeCount = 0;
  }
}
