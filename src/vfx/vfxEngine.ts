import { PieceType } from '../types/chess';

interface Point { x: number; y: number }
interface Particle { x: number; y: number; vx: number; vy: number; gravity: number; size: number; color: string; born: number; life: number }
interface Bolt { pts: Point[]; color: string; coreColor: string; width: number; born: number; life: number }
interface Ring { x: number; y: number; maxR: number; color: string; width: number; born: number; life: number }
interface Crack { paths: Point[][]; color: string; born: number; life: number }
interface Slash { x: number; y: number; radius: number; angle: number; color: string; born: number; life: number }

export class VFXEngine {
  public particles: Particle[] = [];
  public bolts: Bolt[] = [];
  public rings: Ring[] = [];
  public cracks: Crack[] = [];
  public slashes: Slash[] = [];
  public shake = 0;
  public flashAlpha = 0;
  public flashColor = '#ffffff';

  public clear() {
    this.particles = [];
    this.bolts = [];
    this.rings = [];
    this.cracks = [];
    this.slashes = [];
    this.shake = 0;
    this.flashAlpha = 0;
  }

  public isActive(): boolean {
    return (
      this.particles.length > 0 ||
      this.bolts.length > 0 ||
      this.rings.length > 0 ||
      this.cracks.length > 0 ||
      this.slashes.length > 0 ||
      this.shake > 0.2 ||
      this.flashAlpha > 0.01
    );
  }

  private jagged(x1: number, y1: number, x2: number, y2: number, segments: number, jitter: number): Point[] {
    const pts: Point[] = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const offset = (Math.random() - 0.5) * 2 * jitter;
      pts.push({ x: x1 + dx * t + nx * offset, y: y1 + dy * t + ny * offset });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private spawnParticles(cx: number, cy: number, count: number, colors: string[], sMin: number, sMax: number, szMin: number, szMax: number, lifeMs: number, gravity = 0) {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = sMin + Math.random() * (sMax - sMin);
      this.particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity,
        size: szMin + Math.random() * (szMax - szMin),
        color: colors[Math.floor(Math.random() * colors.length)],
        born: now,
        life: lifeMs * (0.7 + Math.random() * 0.5),
      });
    }
  }

  private spawnRing(cx: number, cy: number, maxR: number, color: string, width: number, lifeMs: number, delayMs = 0) {
    this.rings.push({ x: cx, y: cy, maxR, color, width, born: performance.now() + delayMs, life: lifeMs });
  }

  private spawnCracks(cx: number, cy: number, radius: number, rays: number, color: string, lifeMs: number) {
    const paths: Point[][] = [];
    for (let i = 0; i < rays; i++) {
      const a = (Math.PI * 2 * i) / rays + (Math.random() - 0.5) * 0.45;
      const len = radius * (0.65 + Math.random() * 0.5);
      paths.push(this.jagged(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, 5, 7));
    }
    this.cracks.push({ paths, color, born: performance.now(), life: lifeMs });
  }

  private spawnLightning(x1: number, y1: number, x2: number, y2: number, color: string, coreColor: string, width: number, jitter: number, lifeMs: number, branches = 2) {
    const now = performance.now();
    this.bolts.push({ pts: this.jagged(x1, y1, x2, y2, 9, jitter), color, coreColor, width, born: now, life: lifeMs });
    for (let b = 0; b < branches; b++) {
      const t = 0.25 + Math.random() * 0.5;
      const bx = x1 + (x2 - x1) * t;
      const by = y1 + (y2 - y1) * t;
      this.bolts.push({
        pts: this.jagged(bx, by, bx + (Math.random() - 0.5) * 90, by + (Math.random() - 0.5) * 90, 5, jitter * 0.65),
        color, coreColor, width: Math.max(1.5, width * 0.55), born: now, life: lifeMs * 0.85,
      });
    }
  }

  public triggerKingCapture(tx: number, ty: number, sq: number) {
    this.spawnLightning(tx - 40, 0, tx, ty, '#f43f5e', '#ffffff', 6.5, 24, 650, 3);
    this.spawnLightning(tx + 40, 0, tx, ty, '#fbbf24', '#ffffff', 6.5, 24, 650, 3);
    this.spawnLightning(tx, 0, tx, ty, '#38bdf8', '#ffffff', 5.5, 20, 620, 2);
    this.spawnCracks(tx, ty, sq * 2.1, 10, '#f59e0b', 950);
    this.spawnRing(tx, ty, sq * 2.6, '#fbbf24', 6, 750, 0);
    this.spawnRing(tx, ty, sq * 3.4, '#f43f5e', 4.5, 850, 120);
    this.spawnRing(tx, ty, sq * 4.2, '#38bdf8', 3, 920, 240);
    this.spawnParticles(tx, ty, 65, ['#fde047', '#fbbf24', '#f43f5e', '#38bdf8', '#ffffff'], 2.2, 8.2, 3, 7, 920, 0.06);
    this.shake = 16;
    this.flashAlpha = 0.42;
    this.flashColor = '#fef3c7';
  }

  public triggerPieceSkill(
    pieceType: PieceType,
    fx: number, fy: number, tx: number, ty: number, sq: number,
    isCapture: boolean, justRevealed: boolean, isPromo: boolean,
    checkPos: Point | null
  ) {
    if (pieceType === 'Q') {
      this.spawnLightning(fx, fy, tx, ty, '#a855f7', '#fef08a', 4, 16, 360, 2);
      this.spawnLightning(tx + (Math.random() - 0.5) * 24, 0, tx, ty, '#38bdf8', '#ffffff', 5.5, 22, 440, 3);
      this.spawnRing(tx, ty, sq * 1.35, '#c084fc', 4, 440);
      this.spawnParticles(tx, ty, isCapture ? 34 : 20, ['#fef08a', '#38bdf8', '#c084fc', '#ffffff'], 1.4, 5.2, 2.5, 5.5, 480);
      this.shake = Math.max(this.shake, isCapture ? 10 : 6);
      this.flashAlpha = 0.2;
      this.flashColor = '#e0f2fe';
    } else if (pieceType === 'R') {
      this.spawnLightning(fx, fy, tx, ty, '#f97316', '#fef08a', 5.5, 7, 320, 1);
      this.spawnRing(tx, ty, sq * 1.45, '#f97316', 5, 440);
      this.spawnRing(tx, ty, sq * 2.0, '#fb923c', 2.8, 520, 70);
      this.spawnParticles(tx, ty, isCapture ? 32 : 18, ['#f97316', '#ef4444', '#facc15', '#fde68a'], 1.5, 5.0, 3, 6.2, 460);
      this.shake = Math.max(this.shake, isCapture ? 11 : 7);
    } else if (pieceType === 'B') {
      this.bolts.push({ pts: [{ x: fx, y: fy }, { x: tx, y: ty }], color: '#22d3ee', coreColor: '#ffffff', width: 5, born: performance.now(), life: 340 });
      this.spawnRing(tx, ty, sq * 1.2, '#67e8f9', 3.5, 380);
      this.spawnParticles(tx, ty, isCapture ? 28 : 16, ['#67e8f9', '#e0f2fe', '#a5f3fc', '#fde047'], 1.2, 4.4, 2.2, 5, 440);
      if (isCapture) this.shake = Math.max(this.shake, 6);
    } else if (pieceType === 'N') {
      this.spawnCracks(tx, ty, sq * 1.35, 7, '#d97706', 680);
      this.spawnRing(tx, ty, sq * 1.4, '#f59e0b', 4.5, 420, 0);
      this.spawnRing(tx, ty, sq * 2.35, '#d6b48a', 3, 560, 80);
      this.spawnRing(tx, ty, sq * 3.1, '#a8845c', 2, 660, 150);
      this.spawnParticles(tx, ty, isCapture ? 36 : 24, ['#d6b48a', '#f59e0b', '#78350f', '#fef3c7'], 1.6, 5.6, 2.5, 6, 520, 0.1);
      this.shake = Math.max(this.shake, isCapture ? 13 : 9);
    } else if (pieceType === 'P') {
      this.slashes.push({ x: tx, y: ty, radius: sq * 0.62, angle: Math.atan2(ty - fy, tx - fx), color: '#fde047', born: performance.now(), life: 260 });
      this.spawnParticles(tx, ty, isCapture ? 24 : 12, ['#facc15', '#fde68a', '#fb923c'], 1.0, 3.8, 2, 4.2, 340);
      if (isCapture) {
        this.spawnRing(tx, ty, sq * 0.9, '#facc15', 3, 320);
        this.shake = Math.max(this.shake, 5);
      }
    } else if (pieceType === 'K') {
      this.spawnRing(tx, ty, sq * 1.35, '#fbbf24', 4, 440, 0);
      this.spawnRing(tx, ty, sq * 2.1, '#fde68a', 2.2, 540, 80);
      this.spawnParticles(tx, ty, isCapture ? 26 : 14, ['#fbbf24', '#fef3c7', '#f59e0b'], 1.0, 3.6, 2.2, 4.8, 420);
    }

    if (isCapture) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnLightning(tx, ty, tx + Math.cos(a) * sq * 0.72, ty + Math.sin(a) * sq * 0.72, '#38bdf8', '#ffffff', 2.5, 9, 300, 0);
      }
    }
    if (justRevealed) {
      this.spawnRing(tx, ty, sq * 0.95, '#f59e0b', 3.5, 420);
      this.spawnParticles(tx, ty, 18, ['#fbbf24', '#c084fc', '#ffffff'], 1.2, 4.2, 2.2, 4.5, 460);
    }
    if (isPromo) {
      this.spawnLightning(tx, 0, tx, ty, '#fbbf24', '#ffffff', 6, 18, 460, 3);
      this.spawnRing(tx, ty, sq * 1.6, '#fde047', 5, 520);
      this.spawnParticles(tx, ty, 40, ['#fde047', '#fbbf24', '#ffffff', '#f97316'], 1.6, 6.0, 3, 6, 560);
      this.shake = 10;
    }
    if (checkPos) {
      this.spawnLightning(checkPos.x, 0, checkPos.x, checkPos.y, '#f43f5e', '#fecdd3', 5.5, 20, 480, 3);
      this.spawnRing(checkPos.x, checkPos.y, sq * 1.35, '#f43f5e', 4.5, 460);
      this.shake = Math.max(this.shake, 9);
      this.flashAlpha = 0.18;
      this.flashColor = '#fda4af';
    }
  }

  public render(ctx: CanvasRenderingContext2D, now: number, size: number) {
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();
      this.flashAlpha *= 0.86;
    }

    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const cr = this.cracks[i];
      const t = (now - cr.born) / cr.life;
      if (t >= 1) { this.cracks.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      cr.paths.forEach((pts) => {
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = '#1c1208';
        ctx.lineWidth = 4.2;
        ctx.stroke();
        ctx.strokeStyle = cr.color;
        ctx.lineWidth = 1.6;
        ctx.shadowColor = cr.color;
        ctx.shadowBlur = 8;
        ctx.stroke();
      });
      ctx.restore();
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      if (now < rg.born) continue;
      const t = (now - rg.born) / rg.life;
      if (t >= 1) { this.rings.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.maxR * ease, 0, Math.PI * 2);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.width * (1 - t * 0.6);
      ctx.shadowColor = rg.color;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      const t = (now - sl.born) / sl.life;
      if (t >= 1) { this.slashes.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius * (0.7 + t * 0.45), -0.85, 0.85);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = 6 * (1 - t * 0.7);
      ctx.lineCap = 'round';
      ctx.shadowColor = sl.color;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      const t = (now - b.born) / b.life;
      if (t >= 1) { this.bolts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      b.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * 2.1;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.strokeStyle = b.coreColor;
      ctx.lineWidth = Math.max(1.2, b.width * 0.7);
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      const t = (now - pt.born) / pt.life;
      if (t >= 1) { this.particles.splice(i, 1); continue; }
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.gravity;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.shake > 0.2) this.shake *= 0.82;
    else this.shake = 0;
  }
}
