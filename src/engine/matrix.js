/**
 * Lightweight 2D affine matrix (Mat3) and 3D projection matrix (Mat4) helpers.
 */

export class Mat3 {
  constructor(values = null) {
    this.m = values ? Float64Array.from(values) : new Float64Array([
      1, 0, 0,
      0, 1, 0,
      0, 0, 1
    ]);
  }

  static identity() {
    return new Mat3();
  }

  static translation(tx, ty) {
    return new Mat3([1, 0, tx, 0, 1, ty, 0, 0, 1]);
  }

  static scale(sx, sy = sx) {
    return new Mat3([sx, 0, 0, 0, sy, 0, 0, 0, 1]);
  }

  static rotation(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return new Mat3([c, -s, 0, s, c, 0, 0, 0, 1]);
  }

  static fromTRS(tx, ty, rad, sx = 1, sy = sx) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return new Mat3([
      c * sx, -s * sy, tx,
      s * sx, c * sy, ty,
      0, 0, 1
    ]);
  }

  clone() {
    return new Mat3(this.m);
  }

  multiply(other) {
    const a = this.m;
    const b = other.m;
    return new Mat3([
      a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
      a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
      a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
      a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
      a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
      a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
      a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
      a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
      a[6] * b[2] + a[7] * b[5] + a[8] * b[8]
    ]);
  }

  determinant() {
    const m = this.m;
    return (
      m[0] * (m[4] * m[8] - m[5] * m[7]) -
      m[1] * (m[3] * m[8] - m[5] * m[6]) +
      m[2] * (m[3] * m[7] - m[4] * m[6])
    );
  }

  inverse() {
    const m = this.m;
    const det = this.determinant();
    if (Math.abs(det) < 1e-8) return null;
    const inv = 1 / det;
    return new Mat3([
      (m[4] * m[8] - m[5] * m[7]) * inv,
      (m[2] * m[7] - m[1] * m[8]) * inv,
      (m[1] * m[5] - m[2] * m[4]) * inv,
      (m[5] * m[6] - m[3] * m[8]) * inv,
      (m[0] * m[8] - m[2] * m[6]) * inv,
      (m[2] * m[3] - m[0] * m[5]) * inv,
      (m[3] * m[7] - m[4] * m[6]) * inv,
      (m[1] * m[6] - m[0] * m[7]) * inv,
      (m[0] * m[4] - m[1] * m[3]) * inv
    ]);
  }

  transformPoint(x, y) {
    const m = this.m;
    return {
      x: m[0] * x + m[1] * y + m[2],
      y: m[3] * x + m[4] * y + m[5]
    };
  }

  transformVector(x, y) {
    const m = this.m;
    return {
      x: m[0] * x + m[1] * y,
      y: m[3] * x + m[4] * y
    };
  }

  applyToCanvas(ctx) {
    const m = this.m;
    ctx.transform(m[0], m[3], m[1], m[4], m[2], m[5]);
  }
}

export class Mat4 {
  constructor(values = null) {
    this.m = values ? Float64Array.from(values) : new Float64Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
  }

  static identity() {
    return new Mat4();
  }

  static translation(x, y, z) {
    return new Mat4([
      1, 0, 0, x,
      0, 1, 0, y,
      0, 0, 1, z,
      0, 0, 0, 1
    ]);
  }

  static scale(x, y = x, z = x) {
    return new Mat4([
      x, 0, 0, 0,
      0, y, 0, 0,
      0, 0, z, 0,
      0, 0, 0, 1
    ]);
  }

  static rotationZ(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return new Mat4([
      c, -s, 0, 0,
      s, c, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
  }

  static rotationY(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return new Mat4([
      c, 0, s, 0,
      0, 1, 0, 0,
      -s, 0, c, 0,
      0, 0, 0, 1
    ]);
  }

  static perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Mat4([
      f / Math.max(0.001, aspect), 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, 2 * far * near * nf,
      0, 0, -1, 0
    ]);
  }

  static ortho(left, right, bottom, top, near, far) {
    const rl = right - left;
    const tb = top - bottom;
    const fn = far - near;
    return new Mat4([
      2 / rl, 0, 0, -(right + left) / rl,
      0, 2 / tb, 0, -(top + bottom) / tb,
      0, 0, -2 / fn, -(far + near) / fn,
      0, 0, 0, 1
    ]);
  }

  multiply(other) {
    const a = this.m;
    const b = other.m;
    const out = new Float64Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        out[r * 4 + c] =
          a[r * 4] * b[c] +
          a[r * 4 + 1] * b[4 + c] +
          a[r * 4 + 2] * b[8 + c] +
          a[r * 4 + 3] * b[12 + c];
      }
    }
    return new Mat4(out);
  }

  transformPoint3(x, y, z) {
    const m = this.m;
    const w = m[12] * x + m[13] * y + m[14] * z + m[15];
    const invW = Math.abs(w) > 1e-8 ? 1 / w : 1;
    return {
      x: (m[0] * x + m[1] * y + m[2] * z + m[3]) * invW,
      y: (m[4] * x + m[5] * y + m[6] * z + m[7]) * invW,
      z: (m[8] * x + m[9] * y + m[10] * z + m[11]) * invW
    };
  }
}
