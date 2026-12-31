/**
 * 3D vector utilities for depth-sorted starfields, tilted camera projections,
 * and layered parallax particle bursts.
 */

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  clone() {
    return new Vec3(this.x, this.y, this.z);
  }

  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }

  scale(s) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    this.z *= v.z;
    return this;
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  cross(v) {
    return new Vec3(
      this.y * v.z - this.z * v.y,
      this.z * v.x - this.x * v.z,
      this.x * v.y - this.y * v.x
    );
  }

  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  length() {
    return Math.sqrt(this.lengthSq());
  }

  normalize() {
    const len = this.length();
    if (len > 1e-6) {
      this.x /= len;
      this.y /= len;
      this.z /= len;
    }
    return this;
  }

  normalized() {
    return this.clone().normalize();
  }

  distanceTo(v) {
    return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
  }

  distanceSqTo(v) {
    const dx = this.x - v.x;
    const dy = this.y - v.y;
    const dz = this.z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }

  lerp(target, t) {
    this.x += (target.x - this.x) * t;
    this.y += (target.y - this.y) * t;
    this.z += (target.z - this.z) * t;
    return this;
  }

  reflect(normal) {
    const d = 2 * this.dot(normal);
    this.x -= d * normal.x;
    this.y -= d * normal.y;
    this.z -= d * normal.z;
    return this;
  }

  rotateX(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const y = this.y * c - this.z * s;
    const z = this.y * s + this.z * c;
    this.y = y;
    this.z = z;
    return this;
  }

  rotateY(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const x = this.x * c + this.z * s;
    const z = -this.x * s + this.z * c;
    this.x = x;
    this.z = z;
    return this;
  }

  rotateZ(rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const x = this.x * c - this.y * s;
    const y = this.x * s + this.y * c;
    this.x = x;
    this.y = y;
    return this;
  }

  project(focalLength = 420, centerX = 400, centerY = 300) {
    const safeZ = Math.max(1, this.z);
    const scale = focalLength / safeZ;
    return {
      x: centerX + this.x * scale,
      y: centerY + this.y * scale,
      scale
    };
  }

  equals(v, eps = 1e-5) {
    return (
      Math.abs(this.x - v.x) <= eps &&
      Math.abs(this.y - v.y) <= eps &&
      Math.abs(this.z - v.z) <= eps
    );
  }

  toArray() {
    return [this.x, this.y, this.z];
  }

  toString() {
    return `Vec3(${this.x.toFixed(2)}, ${this.y.toFixed(2)}, ${this.z.toFixed(2)})`;
  }

  static add(a, b) {
    return new Vec3(a.x + b.x, a.y + b.y, a.z + b.z);
  }

  static sub(a, b) {
    return new Vec3(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  static scale(v, s) {
    return new Vec3(v.x * s, v.y * s, v.z * s);
  }

  static dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  static cross(a, b) {
    return a.cross(b);
  }

  static lerp(a, b, t) {
    return a.clone().lerp(b, t);
  }

  static up() { return new Vec3(0, 1, 0); }
  static forward() { return new Vec3(0, 0, 1); }
  static right() { return new Vec3(1, 0, 0); }
  static zero() { return new Vec3(0, 0, 0); }
}
