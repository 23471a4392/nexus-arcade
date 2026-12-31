/**
 * Offscreen procedural texture helpers (cached canvases) so neon bricks,
 * star sprites, metal bumpers, and subtle grain render crisply at 60 FPS.
 */

function createBuffer(width, height) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export class ProceduralTextures {
  constructor() {
    this.cache = new Map();
  }

  getBrickTexture(color = '#00ffff', width = 68, height = 20, style = 'bevel') {
    const key = `brick:${color}:${width}x${height}:${style}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = createBuffer(width, height);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#09111f');
    ctx.fillStyle = style === 'solid' ? '#334155' : grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(1, 1, width - 2, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(1, height - 3, width - 2, 2);

    if (style === 'reinforced') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, 2, width - 4, height - 4);
    } else if (style === 'striped') {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let x = -height; x < width + height; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, height);
        ctx.lineTo(x + height, 0);
        ctx.stroke();
      }
    }

    this.cache.set(key, canvas);
    return canvas;
  }

  getGlowSprite(color = '#00ffff', radius = 24) {
    const size = Math.ceil(radius * 2);
    const key = `glow:${color}:${size}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = createBuffer(size, size);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');

    const g = ctx.createRadialGradient(radius, radius, 1, radius, radius, radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    this.cache.set(key, canvas);
    return canvas;
  }

  getGridTile(size = 28, lineColor = 'rgba(0,255,255,0.06)', bgColor = '#060813') {
    const key = `grid:${size}:${lineColor}:${bgColor}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = createBuffer(size, size);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    this.cache.set(key, canvas);
    return canvas;
  }

  getNoisePattern(size = 96, alpha = 0.045) {
    const key = `noise:${size}:${alpha}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = createBuffer(size, size);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.round(alpha * 255);
    }
    ctx.putImageData(img, 0, 0);
    this.cache.set(key, canvas);
    return canvas;
  }

  clear() {
    this.cache.clear();
  }

  get size() {
    return this.cache.size;
  }
}

export const textures = new ProceduralTextures();
