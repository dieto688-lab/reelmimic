#!/usr/bin/env node
/*
 * render_gravedad.mjs — Skia renderer for «El secreto de la gravedad en una Tierra plana»
 * (project gravedad-plana). Dark space vector explainer, 1080x1920@30, frames piped raw to ffmpeg.
 * Modes: --video | --at t,t,... [--outdir] [--tag] | --range a:b:st
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = '/home/user/reelmimic/projects/gravedad-plana';
const TOOL = '/home/user/reelmimic/tools';
const FF = execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();

const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json'), 'utf8'));
const SHOTS = tl.shots, EV = tl.events;
const W = tl.width, H = tl.height, FPS = tl.fps, TOTAL = tl.total;

for (const f of ['Baloo2-ExtraBold.ttf', 'Nunito-ExtraBold.ttf', 'Nunito-Black.ttf'])
  GlobalFonts.registerFromPath(path.join(TOOL, 'fonts', f), f.split('-')[0]);

// palette
const DEEP = '#0B1026', DEEP2 = '#141B3D', INK = '#0B1026', STAR = '#FFFFFF',
  CYAN = '#4FD8EB', AMBER = '#FFB03A', RED = '#E23E2B', BLUE = '#3D7EEB',
  GREEN = '#3FA65C', WHITE = '#FFFFFF', GREY = '#8A93B8', VIOLET = '#8B7BD8';
const CARD = '#141B3D';

// easing
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eo = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eout = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const eback = t => { const c = 1.7; t = clamp(t, 0, 1); const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------- helpers ----------
function fillRR(ctx, x, y, w, h, r, fill, stroke = null, lw = 6) {
  ctx.beginPath();
  const rr2 = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr2, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr2);
  ctx.arcTo(x + w, y + h, x, y + h, rr2);
  ctx.arcTo(x, y + h, x, y, rr2);
  ctx.arcTo(x, y, x + w, y, rr2);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function circle(ctx, x, y, r, fill, stroke = null, lw = 5) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function glow(ctx, x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + ''); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function text(ctx, str, x, y, { size = 60, font = 'Baloo2', fill = WHITE, stroke = null, sw = 10, align = 'center', base = 'alphabetic', weight = '', glowColor = null } = {}) {
  ctx.font = `${weight} ${size}px "${font}"`;
  ctx.textAlign = align; ctx.textBaseline = base;
  if (glowColor) { ctx.save(); ctx.shadowColor = glowColor; ctx.shadowBlur = size * 0.5; }
  if (stroke) { ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
  if (glowColor) ctx.restore();
}
const pop = (u, t0, dur = 0.34) => eback(seg(u, t0, t0 + dur));

// starfield
function stars(ctx, t, { drift = 6, n = 110, seed = 1, area = [0, 0, W, H] } = {}) {
  for (let i = 0; i < n; i++) {
    const bx = rnd(i * 3.7 + seed) * W, by = rnd(i * 9.1 + seed + 40) * H;
    const x = ((bx + t * drift * (0.4 + rnd(i + 77)) * (i % 2 ? 1 : -0.6)) % W + W) % W;
    const y = by;
    const r = 0.8 + rnd(i + 13) * 2.2;
    const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1 + rnd(i) * 2) + i * 1.7), 2);
    ctx.globalAlpha = tw * (0.35 + rnd(i + 5) * 0.55);
    circle(ctx, x, y, r, i % 9 === 0 ? CYAN : STAR);
  }
  ctx.globalAlpha = 1;
}
function nebula(ctx, t, seed = 0) {
  const blobs = [[240, 380, 460, VIOLET, 0.10], [860, 1250, 520, CYAN, 0.07], [180, 1500, 420, BLUE, 0.06]];
  blobs.forEach(([x0, y0, r, c, a], i) => {
    const x = x0 + Math.sin(t * 0.13 + seed + i * 2) * 40, y = y0 + Math.cos(t * 0.11 + seed + i) * 30;
    glow(ctx, x, y, r, c, a);
  });
}
function spaceBG(ctx, t, { drift = 6, seed = 1 } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, DEEP); g.addColorStop(0.55, DEEP2); g.addColorStop(1, DEEP);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  nebula(ctx, t, seed);
  stars(ctx, t, { drift, seed });
}
function vignette(ctx) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,4,14,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---------- 3D space / 2D flat world ----------
// Volumetric-shaded planet (3D) — light from top-left, terminator, atmosphere rim.
function shadedPlanet(ctx, x, y, r, { rot = 0, base = '#1E4FA8', light = '#7FB4FF', dark = '#0A1330', continents = true, atmos = true } = {}) {
  glow(ctx, x, y, r * 1.35, 'rgba(120,190,255,1)', 0.20);
  const g = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.08, x, y, r * 1.25);
  g.addColorStop(0, light); g.addColorStop(0.42, base); g.addColorStop(1, dark);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  if (continents) { // flat 2D continents (the design stays 2D)
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#2E8F57';
    const blobs = [[-0.32, -0.30, 0.36], [0.18, -0.12, 0.30], [-0.05, 0.35, 0.26], [0.42, 0.30, 0.22]];
    blobs.forEach(([bx, by, br], i) => {
      const cx2 = x + Math.cos(rot + bx * 6) * r * ((bx + 1.2) * 0.55), cy2 = y + by * r;
      ctx.beginPath(); ctx.ellipse(cx2, cy2, r * br, r * br * 0.72, rot + i, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  if (atmos) {
    ctx.beginPath(); ctx.arc(x, y, r * 1.045, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(140,200,255,0.4)'; ctx.lineWidth = Math.max(6, r * 0.03); ctx.stroke();
  }
}

// Background with real depth: 3 star layers + nebula, each with its own parallax
// factor and zoom-follow, driven by the camera of the current frame.
function spaceBG3D(ctx, t, cam, seed = 1) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, DEEP); g.addColorStop(0.55, DEEP2); g.addColorStop(1, DEEP);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const nb = [[240, 380, 470, VIOLET, 0.10], [860, 1250, 540, CYAN, 0.07], [180, 1500, 430, BLUE, 0.06], [900, 300, 380, '#6E5BD8', 0.06]];
  nb.forEach(([x0, y0, r, c, a], i) => {
    const px = x0 + Math.sin(t * 0.12 + seed + i * 2) * 30 - cam.cx * 0.15;
    const py = y0 + Math.cos(t * 0.10 + seed + i) * 24 - cam.cy * 0.15;
    glow(ctx, px, py, r, c, a);
  });
  const layers = [
    { f: 0.30, n: 70, rmin: 0.7, rmax: 1.6, alpha: 0.55, drift: 3 },
    { f: 0.62, n: 55, rmin: 1.2, rmax: 2.4, alpha: 0.80, drift: 5 },
    { f: 1.0, n: 38, rmin: 1.8, rmax: 3.2, alpha: 1.0, drift: 7 },
  ];
  layers.forEach((L, li) => {
    const zf = 1 + (cam.zoom - 1) * L.f;
    for (let i = 0; i < L.n; i++) {
      const id = li * 97 + i;
      const bx = rnd(id * 3.7 + seed) * W, by = rnd(id * 9.1 + seed + 40) * H;
      const wx = (((bx + t * L.drift * (i % 2 ? 1 : -0.5)) % W) + W) % W;
      const wy = ((by % H) + H) % H;
      let x = W / 2 + (wx - W / 2 - cam.cx * L.f) * zf;
      let y = H / 2 + (wy - H / 2 - cam.cy * L.f) * zf;
      x = ((x % W) + W) % W; y = ((y % H) + H) % H;
      const r = (L.rmin + rnd(id + 13) * (L.rmax - L.rmin)) * (0.8 + 0.2 * zf);
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1 + rnd(id) * 2) + id * 1.7), 2);
      ctx.globalAlpha = tw * L.alpha * (0.35 + rnd(id + 5) * 0.5);
      circle(ctx, x, y, r, id % 9 === 0 ? CYAN : STAR);
    }
  });
  ctx.globalAlpha = 1;
}

// FLAT 2D disc seen in 3D space: tilted ellipse, uniform fill, thin coin edge.
function discTilt(ctx, cx, cy, rx, ry, { pulse = 0, rings = 4, thick = 18 } = {}) {
  if (rx <= 1) return;
  glow(ctx, cx, cy - ry, Math.max(rx, ry) * 1.3, CYAN, 0.10);
  ctx.beginPath(); ctx.ellipse(cx, cy + thick, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0C1130'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(150,180,255,0.5)'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#131A3C'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(160,190,255,0.9)'; ctx.stroke();
  for (let i = 1; i <= rings; i++) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * i / (rings + 0.4), ry * i / (rings + 0.4), 0, 0, Math.PI * 2);
    ctx.setLineDash([12, 16]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(140,170,255,${0.30 - i * 0.03})`;
    ctx.stroke(); ctx.setLineDash([]);
  }
  const pp = 0.6 + 0.4 * Math.sin(pulse * 3);
  glow(ctx, cx, cy, Math.max(60, rx * 0.22) * (1 + 0.2 * pp), CYAN, 0.5);
  circle(ctx, cx, cy, Math.max(14, rx * 0.06), CYAN, WHITE, 3);
}

// earth sphere with continents
function earth(ctx, x, y, r, { rot = 0, glowC = BLUE } = {}) {
  glow(ctx, x, y, r * 1.35, glowC, 0.30);
  circle(ctx, x, y, r, '#1E4FA8', 'rgba(255,255,255,0.85)', 4);
  // atmosphere rim
  ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120,190,255,0.35)'; ctx.lineWidth = 10; ctx.stroke();
  // continents (clip to sphere)
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = GREEN;
  const blobs = [[-0.32, -0.30, 0.36], [0.18, -0.12, 0.30], [-0.05, 0.35, 0.26], [0.42, 0.30, 0.22]];
  blobs.forEach(([bx, by, br], i) => {
    const cx2 = x + Math.cos(rot + bx * 6) * r * ((bx + 1.2) * 0.55), cy2 = y + by * r;
    ctx.beginPath();
    ctx.ellipse(cx2, cy2, r * br, r * br * 0.72, rot + i, 0, Math.PI * 2); ctx.fill();
  });
  // shading crescent
  const sh = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.1, x, y, r * 1.4);
  sh.addColorStop(0, 'rgba(255,255,255,0.16)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,10,0.5)');
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
// arrow (optionally animated draw)
function arrow(ctx, x1, y1, x2, y2, { color = CYAN, lw = 8, p = 1, head = 26, glowC = null } = {}) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const e = { x: x1 + dx * p, y: y1 + dy * p };
  if (glowC) glow(ctx, (x1 + e.x) / 2, (y1 + e.y) / 2, L * 0.6, glowC, 0.16);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(e.x, e.y);
  ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke();
  if (p > 0.85) {
    const a = Math.atan2(dy, dx), hp = (p - 0.85) / 0.15;
    ctx.save(); ctx.translate(x2, y2); ctx.rotate(a); ctx.globalAlpha = hp;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-head, -head * 0.55); ctx.lineTo(-head, head * 0.55); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
}
// astronaut: helmet + capsule body + backpack + limbs; rot in radians; grip pose option
function astronaut(ctx, x, y, s, { rot = 0, hang = 0, bob = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const hs = s * 0.30;                       // helmet radius
  const bh = s * 0.62, bw = s * 0.40;        // body capsule
  ctx.save(); ctx.translate(0, bob);
  // backpack
  fillRR(ctx, -bw * 0.95, -hs * 0.4, bw * 0.55, bh * 0.75, bw * 0.2, '#26305C', 'rgba(255,255,255,0.5)', 3);
  // limbs (simple capsules)
  ctx.strokeStyle = '#E8EEFF'; ctx.lineWidth = s * 0.10; ctx.lineCap = 'round';
  const legA = hang ? 0.25 + Math.sin(Date.now() * 0) * 0 : 0.28;
  ctx.beginPath(); ctx.moveTo(-bw * 0.2, bh * 0.30); ctx.lineTo(-bw * 0.75, bh * 0.72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bw * 0.25, bh * 0.32); ctx.lineTo(bw * 0.85, bh * 0.62); ctx.stroke();
  // arms: hang → up to grip; walk → down-forward
  if (hang > 0) {
    ctx.beginPath(); ctx.moveTo(-bw * 0.15, -hs * 0.9); ctx.lineTo(-bw * 0.2, -hs * 2.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bw * 0.35, -hs * 0.85); ctx.lineTo(bw * 0.42, -hs * 1.95); ctx.stroke();
    circle(ctx, -bw * 0.2, -hs * 2.12, s * 0.075, '#FFD9A8');
    circle(ctx, bw * 0.42, -hs * 2.02, s * 0.075, '#FFD9A8');
  } else {
    ctx.beginPath(); ctx.moveTo(0, -hs * 0.4); ctx.lineTo(bw * 1.05, -hs * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bw * 0.9, hs * 0.9); ctx.stroke();
    circle(ctx, bw * 1.05, -hs * 0.05, s * 0.07, '#FFD9A8');
  }
  // legs boots
  circle(ctx, -bw * 0.75, bh * 0.74, s * 0.08, '#FFD9A8');
  circle(ctx, bw * 0.85, bh * 0.64, s * 0.08, '#FFD9A8');
  // body
  fillRR(ctx, -bw / 2, -hs * 0.7, bw, bh, bw * 0.45, '#DDE6FF', 'rgba(120,150,220,0.9)', 4);
  fillRR(ctx, -bw * 0.3, -hs * 0.3, bw * 0.6, bh * 0.4, bw * 0.2, CYAN, null, 0);
  // helmet
  circle(ctx, 0, -hs * 1.15, hs, '#EAF2FF', 'rgba(140,170,255,0.95)', 5);
  ctx.beginPath(); ctx.arc(0, -hs * 1.15, hs * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = '#16204A'; ctx.fill();
  // visor reflection
  ctx.beginPath(); ctx.arc(-hs * 0.18, -hs * 1.28, hs * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  ctx.restore(); ctx.restore();
}
// top-view disc
function discTop(ctx, cx, cy, r, { rings = 4, u = 1, pulse = 0 } = {}) {
  glow(ctx, cx, cy, r * 1.25, CYAN, 0.12);
  circle(ctx, cx, cy, r, '#111838', 'rgba(140,170,255,0.65)', 4);
  for (let i = 1; i <= rings; i++) {
    ctx.beginPath(); ctx.arc(cx, cy, r * i / (rings + 0.4), 0, Math.PI * 2);
    ctx.setLineDash([14, 18]); ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(140,170,255,${0.30 - i * 0.03})`; ctx.stroke(); ctx.setLineDash([]);
  }
  // center glow
  const pp = 0.6 + 0.4 * Math.sin(pulse * 3);
  glow(ctx, cx, cy, r * 0.30 * (1 + 0.25 * pp), CYAN, 0.5);
  circle(ctx, cx, cy, r * 0.075, CYAN, WHITE, 3);
}
// side slab (disc seen from the side)
function slabSide(ctx, x, y, w, h, { layers = true } = {}) {
  glow(ctx, x + w / 2, y + h / 2, w * 0.6, CYAN, 0.08);
  fillRR(ctx, x, y, w, h, 18, '#131A3C', 'rgba(150,180,255,0.75)', 5);
  if (layers) {
    ctx.fillStyle = 'rgba(79,216,235,0.14)';
    fillRR(ctx, x + 8, y + 8, w - 16, h * 0.18, 10, 'rgba(79,216,235,0.16)');
    fillRR(ctx, x + 8, y + h * 0.40, w - 16, h * 0.16, 10, 'rgba(139,123,216,0.16)');
    fillRR(ctx, x + 8, y + h - h * 0.24, w - 16, h * 0.16, 10, 'rgba(255,176,58,0.14)');
  }
}
// ---------- captions ----------
function drawCaptions(ctx, t) {
  let cur = null;
  for (const s of SHOTS) for (const c of s.captions) if (t >= c.t0 && t < c.t1) cur = c;
  if (!cur) return;
  const p = eout(seg(t - cur.t0, 0, 0.16));
  ctx.save(); ctx.translate(W / 2, 1700); ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
  ctx.globalAlpha = p;
  text(ctx, cur.text, 0, 0, { size: 62, fill: WHITE, stroke: DEEP, sw: 12, base: 'middle', glowColor: 'rgba(79,216,235,0.7)' });
  ctx.restore();
}

// ---------- scenes ----------
function drawShot(ctx, id, u, t) {
  switch (id) {
    case 'G1': {
      shadedPlanet(ctx, 700, 880, 330, { rot: u * 0.05 });
      shadedPlanet(ctx, 250, 1330, 54, { base: '#9AA3C4', light: '#E6EAFF', dark: '#3A4160', continents: false, atmos: false });
      const p = eout(seg(u, 0.35, 0.8));
      if (p > 0) {
        ctx.save(); ctx.globalAlpha = p;
        text(ctx, '¿Y SI FUERA', 540, 330, { size: 92, fill: WHITE, stroke: DEEP, sw: 8, glowColor: 'rgba(79,216,235,0.75)' });
        text(ctx, 'PLANA?', 540, 452, { size: 108, fill: CYAN, stroke: DEEP, sw: 8, glowColor: 'rgba(79,216,235,0.75)' });
        ctx.restore();
      }
      if (u > 2.2) {
        const q = eout(seg(u, 2.2, 2.7));
        ctx.save(); ctx.globalAlpha = q;
        text(ctx, 'EL PROBLEMA NO ES EL BORDE…', 540, 1520, { size: 44, fill: AMBER, font: 'Nunito', weight: '900', glowColor: 'rgba(255,176,58,0.6)' });
        ctx.restore();
      }
      break;
    }
    case 'G2': {
      const ex = 380, ey = 900, er = 300;
      shadedPlanet(ctx, ex, ey, er, { rot: 0.4 });
      // persons on surface + arrows to center
      const pts = [[380, 570], [120, 800], [380, 1230], [660, 660]];
      pts.forEach(([px, py], i) => {
        const a = Math.atan2(ey - py, ex - px);
        astronaut(ctx, px, py, 44, { rot: a + Math.PI / 2 });
        const pp = eout(seg(u, 1.6 + i * 0.55, 2.5 + i * 0.55));
        if (pp > 0) arrow(ctx, px, py, ex, ey, { color: CYAN, lw: 9, p: pp, glowC: CYAN });
      });
      glow(ctx, ex, ey, 60, CYAN, 0.5);
      circle(ctx, ex, ey, 26, CYAN, WHITE, 3);
      if (u > 4.6) {
        const p = pop(u, 4.6);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        fillRR(ctx, 540 - 320, 1420, 640, 120, 60, 'rgba(20,27,61,0.85)', CYAN, 4);
        text(ctx, 'ABAJO = AL CENTRO', 540, 1482, { size: 52, fill: WHITE, base: 'middle', glowColor: 'rgba(79,216,235,0.6)' });
        ctx.restore();
      }
      break;
    }
    case 'G3': {
      const cx = 540, cy = 940;
      const grow = eout(seg(u, 0.15, 1.1));
      discTilt(ctx, cx, cy, 430 * grow, 150 * grow, { pulse: u });
      // edge arc on the rim
      if (u > 1.5) {
        const p = pop(u, 1.5);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        ctx.beginPath(); ctx.ellipse(cx, cy, 442, 158, 0, -0.7, 0.7);
        ctx.strokeStyle = RED; ctx.lineWidth = 10; ctx.stroke();
        text(ctx, 'BORDE', cx + 430, cy - 170, { size: 44, fill: RED, font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      if (u > 2.3) {
        const p = pop(u, 2.3);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        fillRR(ctx, cx - 300, cy - 56, 600, 112, 56, 'rgba(20,27,61,0.9)', CYAN, 4);
        text(ctx, 'UN SOLO CENTRO', cx, cy + 4, { size: 54, fill: WHITE, base: 'middle' });
        ctx.restore();
      }
      break;
    }
    case 'G4': {
      // slab side view: center at (760, 1100), edge left at 150
      slabSide(ctx, 150, 980, 900, 240);
      circle(ctx, 760, 1100, 26, CYAN, WHITE, 3);
      glow(ctx, 760, 1100, 90, CYAN, 0.45);
      text(ctx, 'CENTRO', 760, 1330, { size: 38, fill: CYAN, font: 'Nunito', weight: '900' });
      text(ctx, 'BORDE', 160, 1330, { size: 38, fill: RED, font: 'Nunito', weight: '900' });
      // astronaut walks left along top surface, leaning into the steepening slope
      const ax = lerp(770, 260, eo(seg(u, 0.5, 4.6)));
      const lean = lerp(0.14, 0.58, seg(u, 0.5, 4.6));
      astronaut(ctx, ax, 938, 92, { rot: lean });
      arrow(ctx, ax, 938, 760, 1100, { color: CYAN, lw: 9, p: eout(seg(u, 0.9, 1.6)), glowC: CYAN });
      // diagonal label near the arrow once it is clear
      if (u > 2.6) {
        text(ctx, 'DIAGONAL', (ax + 760) / 2 + 60, (938 + 1100) / 2 - 30, { size: 42, fill: AMBER, font: 'Nunito', weight: '900' });
      }
      text(ctx, 'EL "ABAJO" CAMBIA', 540, 330, { size: 54, fill: WHITE, glowColor: 'rgba(79,216,235,0.55)' });
      break;
    }
    case 'G5': {
      const hitU = EV.hit_P1 - SHOTS[4].start;   // local grab time
      const grabP = seg(u, hitU - 0.9, hitU);    // approach edge
      // world rotation after grab: pivot at grip point
      const rot = eo(seg(u, hitU - 0.15, hitU + 1.0)) * (75 * Math.PI / 180);
      ctx.save();
      if (rot > 0) { ctx.translate(190, 980); ctx.rotate(-rot); ctx.translate(-190, -980); }
      // slab
      slabSide(ctx, 150, 980, 900, 240);
      circle(ctx, 760, 1100, 26, CYAN, WHITE, 3);
      glow(ctx, 760, 1100, 100, CYAN, 0.4);
      text(ctx, 'CENTRO', 760, 1330, { size: 38, fill: CYAN, font: 'Nunito', weight: '900' });
      // ghost arrows showing steepening (before grab)
      if (u < hitU) {
        [620, 460, 330].forEach((gx, i) => {
          ctx.globalAlpha = 0.22;
          const a2 = Math.atan2(1100 - 980, 760 - gx);
          arrow(ctx, gx, 960, gx + Math.cos(a2) * 130, 960 + Math.sin(a2) * 130, { color: CYAN, lw: 7, p: 1 });
          ctx.globalAlpha = 1;
        });
      }
      // astronaut walk then hang
      const walkX = lerp(770, 235, grabP);
      if (u < hitU) {
        const lean2 = lerp(0.14, 0.65, grabP);
        astronaut(ctx, walkX, 938, 96, { rot: lean2 + Math.sin(u * 9) * 0.02 });
        arrow(ctx, walkX, 938, 760, 1100, { color: CYAN, lw: 9, p: 1, glowC: CYAN });
        // slope markers
        ctx.setLineDash([10, 14]);
        ctx.strokeStyle = 'rgba(255,176,58,0.8)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(760, 962); ctx.lineTo(240, 902); ctx.stroke(); ctx.setLineDash([]);
      } else {
        // hanging from the lip at (190, 980); gravity → horizontal toward center
        astronaut(ctx, 150, 1058, 96, { rot: Math.PI / 2, hang: 1, bob: Math.sin(u * 3) * 4 });
        arrow(ctx, 150, 1058, 560, 1100, { color: CYAN, lw: 10, p: 1, glowC: CYAN });
        // dust at grab
        const dp = seg(u, hitU, hitU + 0.5);
        if (dp > 0 && dp < 1) {
          for (let i = 0; i < 8; i++) {
            const a = rnd(i + 3) * Math.PI * 2, d = 30 + dp * (60 + rnd(i) * 120);
            ctx.globalAlpha = 1 - dp;
            circle(ctx, 190 + Math.cos(a) * d, 990 + Math.sin(a) * d * 0.5, 4 + rnd(i + 7) * 5, '#FFD9A8');
            ctx.globalAlpha = 1;
          }
        }
      }
      ctx.restore();
      if (u > hitU) {
        const lp = eout(seg(u, hitU + 0.3, hitU + 0.8));
        if (lp > 0) {
          ctx.save(); ctx.globalAlpha = lp;
          text(ctx, 'EL ESPACIO, DE LADO', 660, 620, { size: 46, fill: AMBER, font: 'Nunito', weight: '900', glowColor: 'rgba(255,176,58,0.5)' });
          ctx.restore();
        }
      }
      text(ctx, 'CAMINAR AL BORDE…', 540, 320, { size: 54, fill: WHITE, glowColor: 'rgba(79,216,235,0.5)' });
      break;
    }
    case 'G6': {
      discTilt(ctx, 430, 1240, 300, 105, { pulse: u });
      // astronaut floating above center
      const bob = Math.sin(u * 2.2) * 16;
      astronaut(ctx, 430, 560 + bob, 90, {});
      arrow(ctx, 430, 560 + bob, 430, 1225, { color: CYAN, lw: 9, p: 1, glowC: CYAN });
      // ruler extending down with labels
      const rp = eo(seg(u, 0.8, 3.6));
      const y0 = 560, y1 = 1180;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(520, y0); ctx.lineTo(520, y0 + (y1 - y0) * rp); ctx.stroke();
      const labels = [['1 m', 0.12], ['10 km', 0.4], ['100 km', 0.68], ['1000 km', 0.95]];
      labels.forEach(([lb, f], i) => {
        const lp = pop(u, 0.8 + f * 2.8 + i * 0.02, 0.3);
        if (lp <= 0.01) return;
        ctx.save(); ctx.globalAlpha = clamp(lp, 0, 1);
        const yl = y0 + (y1 - y0) * f * rp;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(508, yl); ctx.lineTo(532, yl); ctx.stroke();
        text(ctx, lb, 585, yl, { size: 34, fill: GREY, font: 'Nunito', weight: '900', align: 'left' });
        ctx.restore();
      });
      // force bar constant
      if (u > 3.4) {
        const p = pop(u, 3.4);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        fillRR(ctx, 700, 460, 130, 520, 24, 'rgba(20,27,61,0.9)', 'rgba(150,180,255,0.6)', 4);
        fillRR(ctx, 712, 968 - 480, 106, 480, 16, CYAN);
        text(ctx, 'FUERZA', 765, 1030, { size: 34, fill: WHITE, font: 'Nunito', weight: '900' });
        text(ctx, 'IGUAL', 765, 420, { size: 40, fill: AMBER, font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      text(ctx, '¿Y LA ALTURA?', 540, 300, { size: 54, fill: WHITE, glowColor: 'rgba(79,216,235,0.5)' });
      break;
    }
    case 'G7': {
      // panel A: sphere — curve falls with distance²
      const ax = 130, ay = 560, aw = 800, ah = 420;
      fillRR(ctx, ax, ay, aw, ah, 30, 'rgba(20,27,61,0.92)', 'rgba(150,180,255,0.55)', 4);
      text(ctx, 'PLANETA REDONDO', ax + aw / 2, ay + 60, { size: 40, fill: WHITE, font: 'Nunito', weight: '900' });
      circle(ctx, ax + 110, ay + ah - 70, 40, '#1E4FA8', 'rgba(255,255,255,0.6)', 3);
      const cp = eout(seg(u, 0.5, 2.6));
      if (cp > 0) {
        ctx.beginPath();
        for (let i = 0; i <= 60 * cp; i++) {
          const fx = i / 60, gy = ay + ah - 60 - 250 / (1 + fx * 9);
          if (i === 0) ctx.moveTo(ax + 190 + fx * 560, gy); else ctx.lineTo(ax + 190 + fx * 560, gy);
        }
        ctx.strokeStyle = AMBER; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
        text(ctx, 'cae con r²', ax + aw - 120, ay + 120, { size: 34, fill: AMBER, font: 'Nunito', weight: '900' });
      }
      // panel B: disc — flat line
      const bx = 130, by = 1080;
      fillRR(ctx, bx, by, aw, ah, 30, 'rgba(20,27,61,0.92)', 'rgba(79,216,235,0.75)', 5);
      text(ctx, 'DISCO', bx + aw / 2, by + 60, { size: 40, fill: CYAN, font: 'Nunito', weight: '900' });
      const fp = eout(seg(u, 3.4, 4.4));
      if (fp > 0) {
        ctx.beginPath(); ctx.moveTo(bx + 110, by + ah - 160);
        ctx.lineTo(bx + 110 + 600 * fp, by + ah - 160);
        ctx.strokeStyle = CYAN; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
        circle(ctx, bx + 110, by + ah - 160, 22, CYAN, WHITE, 3);
      }
      // punch zoom at 4.85
      const pz = seg(u, 4.85, 5.35);
      if (u > 5.0) {
        ctx.save(); ctx.globalAlpha = clamp(eout(seg(u, 5.0, 5.5)), 0, 1);
        text(ctx, 'CASI NO CAMBIA', bx + aw / 2, by + ah / 2 - 30, { size: 74, fill: WHITE, stroke: DEEP, sw: 6, glowColor: 'rgba(79,216,235,0.8)' });
        ctx.restore();
      }
      break;
    }
    case 'G8': {
      const sw = EV.switch_G8 - SHOTS[7].start;    // local switch time
      const wipe = u < sw ? 0 : eo(seg(u, sw, sw + 0.45));
      if (u < sw || wipe < 1) {
        // sphere horizon: big shaded 3D planet low, camera near surface
        ctx.save();
        if (wipe > 0) ctx.translate(0, -wipe * H);
        shadedPlanet(ctx, 540, 2350, 1150, { rot: 0.3, continents: false });
        // dashed curvature marks
        ctx.setLineDash([16, 20]); ctx.strokeStyle = AMBER; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(540, 2350, 1180, Math.PI * 1.72, Math.PI * 1.28, true); ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, 'ESFERA: EL HORIZONTE SE CURVA', 540, 350, { size: 48, fill: WHITE, glowColor: 'rgba(255,176,58,0.5)' });
        astronaut(ctx, 470, 1128, 78, {});
        ctx.restore();
      }
      if (wipe > 0) {
        ctx.save();
        ctx.translate(0, (1 - wipe) * H);
        // disc plane in perspective: converging lines to vanishing point, straight edge far away
        const vpx = 540, vpy = 700;
        ctx.strokeStyle = 'rgba(140,170,255,0.5)'; ctx.lineWidth = 4;
        for (const dx of [-460, -260, -90, 90, 260, 460]) {
          ctx.beginPath(); ctx.moveTo(540 + dx * 1.4, 1750); ctx.lineTo(vpx, vpy); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(19,26,60,0.85)';
        ctx.beginPath(); ctx.moveTo(60, 1750); ctx.lineTo(vpx, vpy); ctx.lineTo(1020, 1750); ctx.closePath();
        ctx.fill();
        // far edge line glowing
        glow(ctx, 540, vpy, 400, AMBER, 0.5);
        ctx.strokeStyle = AMBER; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(130, vpy); ctx.lineTo(950, vpy); ctx.stroke();
        text(ctx, 'BORDE DEL MUNDO', 540, vpy - 60, { size: 48, fill: AMBER, font: 'Nunito', weight: '900', glowColor: 'rgba(255,176,58,0.7)' });
        text(ctx, 'DISCO: LÍNEA RECTA', 540, 350, { size: 48, fill: WHITE, glowColor: 'rgba(79,216,235,0.5)' });
        text(ctx, 'ESPACIO DE LADO ↓', 540, vpy - 150, { size: 36, fill: GREY, font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      break;
    }
    case 'G9': {
      const sw2 = 3.6;
      if (u < sw2 || true) {
        const half = u < sw2 ? 0 : eo(seg(u, sw2, sw2 + 0.4));
        if (half < 1) {
          ctx.save(); if (half > 0) ctx.translate(0, -half * H);
          shadedPlanet(ctx, 540, 860, 330, { rot: 0.2 });
          // two tilted 3D-feel orbits with satellites (flat 2D strokes)
          const ca = Math.cos(-0.22), sa = Math.sin(-0.22);
          [[430, CYAN], [610, VIOLET]].forEach(([r2, c], i) => {
            ctx.save(); ctx.translate(540, 860); ctx.rotate(-0.22);
            ctx.beginPath(); ctx.ellipse(0, 0, r2, r2 * 0.86, 0, 0, Math.PI * 2);
            ctx.setLineDash([10, 16]); ctx.strokeStyle = c + '88'; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
            ctx.restore();
            const a = u * (1.4 - i * 0.5) + i * 2;
            const px0 = Math.cos(a) * r2, py0 = Math.sin(a) * r2 * 0.86;
            circle(ctx, 540 + px0 * ca - py0 * sa, 860 + px0 * sa + py0 * ca, 16, c, WHITE, 3);
          });
          text(ctx, 'ESFERA: ÓRBITAS CERRADAS ✓', 540, 330, { size: 46, fill: WHITE, glowColor: 'rgba(79,216,235,0.5)' });
          ctx.restore();
        }
        if (half > 0) {
          ctx.save(); ctx.translate(0, (1 - half) * H);
          discTilt(ctx, 540, 1180, 380, 135, { pulse: u });
          // escape spiral path (flat red dashes on the tilted plane)
          const ep = eout(seg(u, sw2 + 0.3, sw2 + 2.6));
          if (ep > 0) {
            ctx.beginPath();
            let px2 = 540, py2 = 1180;
            for (let i = 0; i <= 100 * ep; i++) {
              const f = i / 100, a = f * 5.2, r2 = 150 + f * 620;
              px2 = 540 + Math.cos(a) * r2; py2 = 1180 + Math.sin(a) * r2 * 0.5;
              if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
            }
            ctx.setLineDash([12, 14]); ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.stroke(); ctx.setLineDash([]);
            circle(ctx, px2, py2, 18, RED, WHITE, 3);
            if (ep > 0.75) text(ctx, '✗ SE ESCAPA', px2, py2 - 50, { size: 44, fill: RED, font: 'Nunito', weight: '900' });
          }
          text(ctx, 'DISCO: NINGUNA VUELTA', 540, 330, { size: 46, fill: WHITE, glowColor: 'rgba(226,62,43,0.5)' });
          ctx.restore();
        }
      }
      break;
    }
    case 'G10': {
      shadedPlanet(ctx, 540, 850, 340, { rot: 0.15 });
      const pts = [[540, 480], [860, 780], [760, 1130], [270, 1000]];
      pts.forEach(([px, py], i) => {
        const pp = eout(seg(u, 0.6 + i * 0.4, 1.4 + i * 0.4));
        astronaut(ctx, px, py, 46, { rot: Math.atan2(850 - py, 540 - px) + Math.PI / 2 });
        if (pp > 0) arrow(ctx, px, py, 540, 850, { color: CYAN, lw: 8, p: pp, glowC: CYAN });
      });
      if (u > 2.4) {
        const p = pop(u, 2.4);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        text(ctx, 'EL SECRETO NO ES LA FORMA', 540, 1480, { size: 56, fill: WHITE, glowColor: 'rgba(79,216,235,0.6)' });
        text(ctx, '«ABAJO» ES IGUAL PARA TODOS', 540, 1570, { size: 48, fill: CYAN, font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      break;
    }
    case 'G11': {
      // shooting star
      const sp = seg(u, 0.3, 1.5);
      if (sp > 0 && sp < 1) {
        const sx = lerp(150, 900, sp), sy = lerp(260, 560, sp);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 90 * (1 - sp * 0.4), sy - 56 * (1 - sp * 0.4)); ctx.stroke();
        glow(ctx, sx, sy, 30, WHITE, 0.7);
      }
      const p = pop(u, 0.7);
      if (p > 0.01) {
        ctx.save(); ctx.globalAlpha = clamp(p * 1.5, 0, 1);
        fillRR(ctx, 130, 760, 820, 420, 40, 'rgba(20,27,61,0.95)', CYAN, 5);
        glow(ctx, 540, 970, 430, CYAN, 0.12);
        text(ctx, 'SÍGUEME PARA MÁS', 540, 900, { size: 60, fill: WHITE });
        text(ctx, 'EXPERIMENTOS', 540, 990, { size: 60, fill: WHITE });
        fillRR(ctx, 310, 1050, 460, 90, 45, 'rgba(79,216,235,0.16)', CYAN, 4);
        text(ctx, 'FÍSICA · ESPACIO · DATOS', 540, 1097, { size: 34, fill: CYAN, base: 'middle', font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      break;
    }
  }
}

// ---------- camera ----------
function computeCamera(id, u, t) {
  let zoom = 1, cx = 0, cy = 0;
  const shot = SHOTS.find(s => s.id === id);
  const dur = shot.dur;
  switch (id) {
    case 'G1': zoom = lerp(1.0, 1.08, eo(seg(u, 0, dur))); cy = lerp(20, -30, eo(seg(u, 0, dur))); break;
    case 'G2': zoom = lerp(1.04, 1.10, eo(seg(u, 0, dur))); break;
    case 'G3': zoom = lerp(1.0, 1.12, eo(seg(u, 0, dur))); break;
    case 'G4': zoom = lerp(1.06, 1.12, eo(seg(u, 0, dur))); cx = lerp(20, -30, eo(seg(u, 0, dur))); break;
    case 'G5': {
      zoom = lerp(1.0, 1.10, eo(seg(u, 0, dur)));
      const hitU = EV.hit_P1 - shot.start;
      if (u > hitU && u < hitU + 0.35) { cx += Math.sin((u - hitU) * 55) * 8 * (1 - (u - hitU) / 0.35); }
      break;
    }
    case 'G6': zoom = lerp(1.04, 1.09, eo(seg(u, 0, dur))); break;
    case 'G7': {
      const pz = 4.85;
      if (u < pz) zoom = lerp(1.0, 1.05, seg(u, 0, pz));
      else if (u < pz + 0.5) zoom = lerp(1.05, 1.30, eout(seg(u, pz, pz + 0.5)));
      else zoom = lerp(1.30, 1.24, eout(seg(u, pz + 0.5, pz + 1.2)));
      if (u >= pz) cy = lerp(0, 260, eout(seg(u, pz, pz + 0.5)));   // toward bottom panel
      break;
    }
    case 'G8': zoom = lerp(1.05, 1.10, eo(seg(u, 0, dur))); break;
    case 'G9': zoom = lerp(1.03, 1.08, eo(seg(u, 0, dur))); break;
    case 'G10': zoom = lerp(1.06, 1.12, eo(seg(u, 0, dur))); break;
    case 'G11': zoom = lerp(1.10, 1.02, eo(seg(u, 0, dur))); break;
  }
  return { zoom, cx, cy };
}

function overlays(ctx, id, u, t) {
  // G5 vignette pulse at grab
  if (id === 'G5') {
    const hitU = EV.hit_P1 - SHOTS[4].start;
    if (u > hitU && u < hitU + 0.5) {
      ctx.save(); ctx.globalAlpha = 0.35 * (1 - (u - hitU) / 0.5);
      ctx.fillStyle = '#4FD8EB'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }
  // final fade
  if (id === 'G11' && u > 4.7) { ctx.globalAlpha = clamp((u - 4.7) / 0.7, 0, 1); ctx.fillStyle = DEEP; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  // opening fade from black
  if (id === 'G1' && u < 0.4) { ctx.globalAlpha = 1 - u / 0.4; ctx.fillStyle = DEEP; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

function renderFrame(t) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = DEEP; ctx.fillRect(0, 0, W, H);
  const shot = SHOTS.find(s => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
  const u = t - shot.start;
  const cam = computeCamera(shot.id, u, t);
  // 3D background (own parallax/zoom-follow) OUTSIDE the world transform;
  // the world (discs, slabs, cards) stays flat 2D inside it.
  spaceBG3D(ctx, t, cam, SHOTS.indexOf(shot) + 1);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-W / 2 - cam.cx, -H / 2 - cam.cy);
  drawShot(ctx, shot.id, u, t);
  ctx.restore();
  overlays(ctx, shot.id, u, t);
  drawCaptions(ctx, t);
  vignette(ctx);
  return canvas;
}

// ---------- modes ----------
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const has = k => argv.includes(k);

if (has('--video')) {
  const out = path.join(ROOT, 'out/video_silent.mp4');
  const ff = spawn(FF, ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS),
    '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = Math.round(TOTAL * FPS);
  (async () => {
    for (let f = 0; f < N; f++) {
      const t = (f + 0.5) / FPS;
      const cv = renderFrame(t);
      const img = cv.getContext('2d').getImageData(0, 0, W, H);
      const buf = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 300 === 0) console.log(`frame ${f}/${N} t=${t.toFixed(2)}`);
    }
    ff.stdin.end();
  })();
  ff.on('close', c => { console.log('video done', c); process.exit(c); });
} else if (has('--at') || has('--range')) {
  const outdir = arg('--outdir', path.join(ROOT, 'out/check'));
  fs.mkdirSync(outdir, { recursive: true });
  const times = [];
  if (has('--at')) arg('--at').split(',').forEach(v => times.push(parseFloat(v)));
  else { const [a, b, st] = arg('--range').split(':').map(Number); for (let t = a; t <= b + 1e-6; t += st) times.push(t); }
  const tag = arg('--tag', 'f');
  for (const t of times) {
    const buf = await renderFrame(t).encode('png');
    const p = path.join(outdir, `${tag}_${t.toFixed(2).replace('.', '_')}.png`);
    fs.writeFileSync(p, buf);
    console.log(p);
  }
}
console.log('render_gravedad ready');
