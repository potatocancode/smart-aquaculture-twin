/**
 * 養殖池俯視動畫（Canvas 2D）
 * - 池水顏色隨 DO 變化（高：藍綠；低：暗褐）
 * - 水車開啟時槳葉轉動 + 水花粒子
 * - 白蝦隨機游動；DO 介於 3 與安全閾值之間為「緊迫」（變黃、變慢、往水車聚集）；
 *   DO < 3 時往池邊聚集（浮頭）並變紅
 * - 日夜色調、太陽 / 月亮、雲量
 */
import { SIM } from '../../config';

export interface PondFrame {
  /** 目前 DO (mg/L) */
  dO: number;
  /** 運轉台數 */
  nOn: number;
  /** 水車總台數 */
  nTotal: number;
  /** 當日分鐘 */
  minute: number;
  /** 真實雲量係數 0–1 */
  cloud: number;
  /** 真實相對日照 0–1 */
  light: number;
  /** 是否強調（fail-safe）邊框 */
  alert: boolean;
  /** 安全閾值 (mg/L)：低於此值白蝦進入緊迫狀態 */
  threshold: number;
}

interface Shrimp {
  x: number; y: number; vx: number; vy: number; phase: number; red: number; stress: number;
}
interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; r: number;
}

type RGB = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpC = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** DO → 池水顏色 */
/** 3–8 mg/L 每 1 mg/L 一個色相，讓相差約 1.5 mg/L 的池水一眼可分（例如 5.7 偏綠、7.2 偏藍） */
const WATER_STOPS: [number, RGB][] = [
  [1.5, [52, 34, 16]],    // 暗褐（缺氧）
  [3.0, [98, 74, 28]],    // 泥褐
  [4.0, [112, 106, 36]],  // 橄欖黃
  [5.0, [64, 122, 52]],   // 草綠
  [6.0, [28, 128, 94]],   // 綠松
  [7.0, [22, 116, 138]],  // 青藍
  [8.0, [28, 98, 150]],   // 藍
  [10.0, [36, 82, 150]],  // 深藍（過飽和）
];
function waterColor(dO: number): RGB {
  if (dO <= WATER_STOPS[0][0]) return WATER_STOPS[0][1];
  for (let i = 1; i < WATER_STOPS.length; i++) {
    const [d1, c1] = WATER_STOPS[i];
    const [d0, c0] = WATER_STOPS[i - 1];
    if (dO <= d1) return lerpC(c0, c1, (dO - d0) / (d1 - d0));
  }
  return WATER_STOPS[WATER_STOPS.length - 1][1];
}

/** 日照程度（含晨昏）→ 0 夜晚 … 1 白天 */
function daylight(minute: number): number {
  const h = minute / 60;
  if (h < 5 || h > 19) return 0;
  if (h < 7) return (h - 5) / 2;
  if (h > 17) return (19 - h) / 2;
  return 1;
}

export class PondRenderer {
  private shrimp: Shrimp[] = [];
  private particles: Particle[] = [];
  private paddle: number[] = [];
  private t = 0;
  private w = 0;
  private h = 0;
  private seed = Math.random() * 1000;

  constructor(private ctx: CanvasRenderingContext2D) {}

  resize(w: number, h: number) {
    const first = this.w === 0;
    this.w = w;
    this.h = h;
    if (first || this.shrimp.length === 0) {
      this.shrimp = Array.from({ length: SIM.shrimpCount }, () => ({
        x: 0.2 + Math.random() * 0.6, y: 0.2 + Math.random() * 0.6,
        vx: (Math.random() - 0.5) * 0.05, vy: (Math.random() - 0.5) * 0.05,
        phase: Math.random() * 6.28, red: 0, stress: 0,
      }));
    }
  }

  /** 池子矩形（畫布座標） */
  private pondRect() {
    const pad = Math.min(this.w, this.h) * 0.07;
    return { x: pad, y: pad, w: this.w - pad * 2, h: this.h - pad * 2, r: pad * 0.9 };
  }

  /** 水車位置（池內正規化座標 0–1）與朝向：沿池周繞流配置 */
  private aeratorPose(i: number) {
    // 左上角留給水池標題，第一台水車放在上緣偏右
    const base = [
      { x: 0.58, y: 0.15, ang: 0 },
      { x: 0.86, y: 0.32, ang: Math.PI / 2 },
      { x: 0.78, y: 0.85, ang: Math.PI },
      { x: 0.15, y: 0.7, ang: -Math.PI / 2 },
      { x: 0.86, y: 0.62, ang: Math.PI / 2 },
      { x: 0.45, y: 0.85, ang: Math.PI },
      { x: 0.15, y: 0.45, ang: -Math.PI / 2 },
      { x: 0.5, y: 0.5, ang: Math.PI / 4 },
    ];
    return base[i % base.length];
  }

  draw(f: PondFrame, dt: number) {
    const { ctx } = this;
    const W = this.w, H = this.h;
    if (!W || !H) return;
    this.t += dt;
    const day = daylight(f.minute);
    const pr = this.pondRect();

    // 背景（地面）
    const ground = lerpC([15, 36, 39], [44, 62, 54], day);
    ctx.fillStyle = rgb(ground);
    ctx.fillRect(0, 0, W, H);

    // 堤岸
    ctx.save();
    roundRect(ctx, pr.x - 10, pr.y - 10, pr.w + 20, pr.h + 20, pr.r + 8);
    ctx.fillStyle = rgb(lerpC([40, 34, 26], [104, 88, 62], day));
    ctx.fill();
    ctx.restore();

    // 池水
    const wc = waterColor(f.dO);
    const shade = 0.6 + 0.4 * day;
    const wcDay = lerpC([10, 18, 34], wc, shade);
    ctx.save();
    roundRect(ctx, pr.x, pr.y, pr.w, pr.h, pr.r);
    ctx.clip();
    const g = ctx.createRadialGradient(pr.x + pr.w * 0.45, pr.y + pr.h * 0.4, 10, pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w * 0.7);
    g.addColorStop(0, rgb(lerpC(wcDay, [255, 255, 255], 0.08)));
    g.addColorStop(1, rgb(lerpC(wcDay, [0, 0, 0], 0.35)));
    ctx.fillStyle = g;
    ctx.fillRect(pr.x, pr.y, pr.w, pr.h);

    // 水面波紋（環流）
    ctx.strokeStyle = rgb([255, 255, 255], 0.05 + 0.05 * day);
    ctx.lineWidth = 1.5;
    const flow = f.nOn / Math.max(1, f.nTotal);
    for (let k = 0; k < 7; k++) {
      const rr = 0.12 + k * 0.06;
      const a0 = this.t * (0.05 + 0.25 * flow) + k * 1.3 + this.seed;
      ctx.beginPath();
      ctx.ellipse(pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w * rr, pr.h * rr, 0, a0, a0 + 1.4);
      ctx.stroke();
    }

    // 白蝦
    this.updateShrimp(f, dt);
    for (const s of this.shrimp) {
      const x = pr.x + s.x * pr.w, y = pr.y + s.y * pr.h;
      const ang = Math.atan2(s.vy * pr.h, s.vx * pr.w);
      const col = lerpC(lerpC([236, 232, 222], [255, 206, 48], s.stress), [255, 64, 64], s.red);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = rgb(col, 0.55 + 0.4 * Math.max(day, s.red));
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgb(col, 0.5);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(5, 0); ctx.lineTo(10, -2.5);
      ctx.moveTo(5, 0); ctx.lineTo(10, 2.5);
      ctx.stroke();
      if (s.red > 0.5) {
        // 浮頭漣漪
        ctx.strokeStyle = `rgba(255,90,90,${0.35 * (0.5 + 0.5 * Math.sin(this.t * 6 + s.phase))})`;
        ctx.beginPath();
        ctx.arc(0, 0, 9 + 3 * Math.sin(this.t * 4 + s.phase), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 水車與水花
    for (let i = 0; i < f.nTotal; i++) {
      const on = i < f.nOn;
      const p = this.aeratorPose(i);
      const x = pr.x + p.x * pr.w, y = pr.y + p.y * pr.h;
      if (this.paddle[i] === undefined) this.paddle[i] = 0;
      if (on) {
        this.paddle[i] += dt * 9;
        this.spawnSplash(x, y, p.ang, dt);
      }
      this.drawAerator(x, y, p.ang, this.paddle[i], on, day);
    }
    this.updateParticles(dt);
    for (const q of this.particles) {
      const a = (q.life / q.max);
      ctx.fillStyle = `rgba(235,250,255,${0.65 * a})`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r * (1.4 - a * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    // 夜間暗化
    if (day < 1) {
      ctx.fillStyle = `rgba(6,10,30,${0.26 * (1 - day)})`;
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
    }
    ctx.restore();

    // 邊框
    ctx.save();
    roundRect(ctx, pr.x, pr.y, pr.w, pr.h, pr.r);
    ctx.lineWidth = f.alert ? 5 : 2;
    ctx.strokeStyle = f.alert
      ? `rgba(255,176,32,${0.6 + 0.4 * Math.sin(this.t * 8)})`
      : 'rgba(255,255,255,0.12)';
    ctx.stroke();
    ctx.restore();

    this.drawSky(f, day);
  }

  private drawAerator(x: number, y: number, ang: number, phase: number, on: boolean, day: number) {
    const { ctx } = this;
    const s = Math.min(this.w, this.h) / 300;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(s, s);
    // 浮筒
    ctx.fillStyle = on ? '#e9eef2' : '#9aa3ab';
    ctx.globalAlpha = 0.6 + 0.4 * Math.max(day, 0.5);
    roundRect(ctx, -26, -16, 52, 6, 3); ctx.fill();
    roundRect(ctx, -26, 10, 52, 6, 3); ctx.fill();
    // 軸
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke();
    // 槳葉：俯視時以「沿軸移動的葉片線」表現旋轉
    ctx.strokeStyle = on ? '#fbbf24' : '#6b7280';
    ctx.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      const u = ((k / 6 + phase / (Math.PI * 2)) % 1);
      const yy = Math.cos(u * Math.PI * 2) * 7;
      const vis = Math.sin(u * Math.PI * 2);
      ctx.globalAlpha = on ? 0.35 + 0.65 * Math.abs(vis) : 0.8;
      ctx.beginPath();
      for (const xx of [-16, 8]) {
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + 8, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 馬達
    ctx.fillStyle = on ? '#1f2937' : '#374151';
    roundRect(ctx, -6, -7, 12, 14, 3); ctx.fill();
    ctx.fillStyle = on ? '#34d399' : '#6b7280';
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  private spawnSplash(x: number, y: number, ang: number, dt: number) {
    if (this.particles.length > 420) return;
    const s = Math.min(this.w, this.h) / 300;
    const rate = 70;
    const n = Math.floor(rate * dt + Math.random());
    // 水流方向：垂直於軸（ang + 90°）
    const dx = Math.cos(ang + Math.PI / 2), dy = Math.sin(ang + Math.PI / 2);
    const ax = Math.cos(ang), ay = Math.sin(ang);
    for (let i = 0; i < n; i++) {
      const along = (Math.random() - 0.5) * 44 * s;
      const sp = (30 + Math.random() * 50) * s;
      const max = 0.5 + Math.random() * 0.7;
      this.particles.push({
        x: x + ax * along + dx * 12 * s, y: y + ay * along + dy * 12 * s,
        vx: dx * sp + (Math.random() - 0.5) * 20 * s, vy: dy * sp + (Math.random() - 0.5) * 20 * s,
        life: max, max, r: (1 + Math.random() * 2.2) * s,
      });
    }
  }

  private updateParticles(dt: number) {
    const ps = this.particles;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.8 * dt;
      p.vy *= 1 - 1.8 * dt;
      ps[j++] = p;
    }
    ps.length = j;
  }

  private updateShrimp(f: PondFrame, dt: number) {
    const distress = f.dO < SIM.shrimpDistressDO;
    const stressed = !distress && f.dO < f.threshold;
    const flow = f.nOn / Math.max(1, f.nTotal);
    const k = Math.min(1, dt * 1.5);
    for (const s of this.shrimp) {
      s.red += ((distress ? 1 : 0) - s.red) * k;
      s.stress += ((stressed || distress ? 1 : 0) - s.stress) * k;
      s.phase += dt;
      // 隨機遊走
      s.vx += (Math.random() - 0.5) * 0.25 * dt;
      s.vy += (Math.random() - 0.5) * 0.25 * dt;
      // 環流（水車推動）
      const cx = s.x - 0.5, cy = s.y - 0.5;
      s.vx += -cy * 0.05 * flow * dt;
      s.vy += cx * 0.05 * flow * dt;
      if (s.red > 0.3) {
        // 浮頭：往最近的池邊聚集
        const tx = s.x < 0.5 ? 0.05 : 0.95;
        const ty = s.y < 0.5 ? 0.05 : 0.95;
        const toEdgeX = Math.abs(s.x - tx) < Math.abs(s.y - ty);
        if (toEdgeX) s.vx += (tx - s.x) * 0.6 * dt * s.red;
        else s.vy += (ty - s.y) * 0.6 * dt * s.red;
      }
      if (s.stress > 0.3 && s.red < 0.3) {
        // 緊迫：稍微往最近的水車（含氧較高的水流）聚集
        let best = Infinity, tx = 0.5, ty = 0.5;
        for (let i = 0; i < f.nTotal; i++) {
          const p = this.aeratorPose(i);
          const d = (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
          if (d < best) { best = d; tx = p.x; ty = p.y; }
        }
        s.vx += (tx - s.x) * 0.18 * dt * s.stress;
        s.vy += (ty - s.y) * 0.18 * dt * s.stress;
      }
      const sp = Math.hypot(s.vx, s.vy);
      const maxSp = s.red > 0.5 ? 0.035 : s.stress > 0.5 ? 0.03 : 0.06;
      if (sp > maxSp) { s.vx *= maxSp / sp; s.vy *= maxSp / sp; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 0.04) { s.x = 0.04; s.vx = Math.abs(s.vx); }
      if (s.x > 0.96) { s.x = 0.96; s.vx = -Math.abs(s.vx); }
      if (s.y < 0.05) { s.y = 0.05; s.vy = Math.abs(s.vy); }
      if (s.y > 0.95) { s.y = 0.95; s.vy = -Math.abs(s.vy); }
    }
  }

  private drawSky(f: PondFrame, day: number) {
    const { ctx } = this;
    const r = Math.min(this.w, this.h) * 0.055;
    const x = this.w - r * 1.9, y = r * 1.6;
    const h = f.minute / 60;
    ctx.save();
    if (h >= 5.5 && h <= 18.5) {
      // 太陽：亮度依實際日照
      const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.2);
      glow.addColorStop(0, `rgba(255,210,90,${0.35 + 0.4 * f.light})`);
      glow.addColorStop(1, 'rgba(255,210,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,205,80,${0.55 + 0.45 * day})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgb([15, 36, 39]);
      ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.75, 0, Math.PI * 2); ctx.fill();
    }
    // 雲量：雲越多、越暗
    const cover = clamp01((1 - f.cloud) / 0.8);
    if (cover > 0.05) {
      const grey = lerp(220, 120, cover);
      ctx.fillStyle = `rgba(${grey},${grey},${grey + 8},${0.55 + 0.4 * cover})`;
      const cx = x - r * 0.6, cy = y + r * 0.5;
      for (const [dx, dy, rr] of [[0, 0, 0.7], [0.7, -0.3, 0.8], [1.4, 0.05, 0.6], [0.7, 0.25, 0.65]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + dy * r, rr * r * (0.7 + 0.5 * cover), 0, Math.PI * 2);
        ctx.fill();
      }
      if (cover > 0.7) {
        ctx.strokeStyle = 'rgba(150,190,255,0.7)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const ox = cx + (k * 0.45) * r, oy = cy + r * 0.9 + ((this.t * 40 + k * 7) % (r * 0.8));
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox - 3, oy + 7); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
