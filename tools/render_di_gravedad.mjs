#!/usr/bin/env node
/*
 * render_di_gravedad.mjs — «Datos imposibles» bright cartoon restyle of gravedad-plana.
 * 1080x1920@30, cut-out Mia + Globi, word-by-word subtitles, whip pans, impacts, odometers.
 * Modes: --video | --at t,t,... [--outdir] [--tag]
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { execFileSync, spawn } from 'child_process';

const ROOT = '/home/user/reelmimic/projects/datos-imposibles-gravedad';
const TOOL = '/home/user/reelmimic/tools';
const FF = execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();

const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json'), 'utf8'));
const SHOTS = tl.shots, EV = tl.events;
const W = tl.width, H = tl.height, FPS = tl.fps, TOTAL = tl.total;
const S = {}; for (const s of SHOTS) S[s.id] = s;

for (const f of ['Baloo2-ExtraBold.ttf', 'Nunito-ExtraBold.ttf', 'Nunito-Black.ttf'])
  GlobalFonts.registerFromPath(path.join(TOOL, 'fonts', f), f.split('-')[0]);

// ---- master palette (bright, no dark backgrounds) ----
const RED = '#D52B1E', BLUE = '#0039A6', SKY = '#5DB8FF', GREEN = '#3DBE7A',
  YELLOW = '#FFD23F', ORANGE = '#F4A340', WHITE = '#FFFFFF',
  VIOLET = '#7C5CE0', CREAM = '#FFF6E5', SKYBG = '#CFE9FF', SKYBG2 = '#EAF6FF',
  INK = '#1E2440', SKIN = '#E8A96C', HAIR = '#23232B', BROWN = '#8C5A34',
  TEAL = '#2FA8C4', REDSOFT = '#F26B5E';

// easing
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eo = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eout = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const eback = t => { const c = 1.7; t = clamp(t, 0, 1); const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const pop = (u, t0, dur = 0.30) => eback(seg(u, t0, t0 + dur));

// ---------- primitive helpers ----------
function fillRR(ctx, x, y, w, h, r, fill, stroke = null, lw = 6) {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath();
  const rr2 = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr2, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr2);
  ctx.arcTo(x + w, y + h, x, y + h, rr2);
  ctx.arcTo(x, y + h, x, y, rr2);
  ctx.arcTo(x, y, x + w, y, rr2);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function circle(ctx, x, y, r, fill, stroke = null, lw = 6) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, rot, fill, stroke = null, lw = 5) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function glow(ctx, x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + ''); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function text(ctx, str, x, y, { size = 60, font = 'Baloo2', fill = WHITE, stroke = INK, sw = 10, align = 'center', base = 'alphabetic', weight = '', glowColor = null } = {}) {
  ctx.font = `${weight} ${size}px "${font}"`;
  ctx.textAlign = align; ctx.textBaseline = base;
  if (glowColor) { ctx.save(); ctx.shadowColor = glowColor; ctx.shadowBlur = size * 0.45; }
  if (stroke) { ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
  if (glowColor) ctx.restore();
}
function measure(ctx, str, size, font = 'Baloo2', weight = '') {
  ctx.font = `${weight} ${size}px "${font}"`;
  return ctx.measureText(str).width;
}
function arrow(ctx, x1, y1, x2, y2, { color = BLUE, lw = 9, p = 1, head = 26, glowC = null } = {}) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const e = { x: x1 + dx * p, y: y1 + dy * p };
  if (glowC) glow(ctx, (x1 + e.x) / 2, (y1 + e.y) / 2, L * 0.6, glowC, 0.18);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(e.x, e.y);
  ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke();
  if (p > 0.8) {
    const a = Math.atan2(dy, dx), hp = (p - 0.8) / 0.2;
    ctx.save(); ctx.translate(x2, y2); ctx.rotate(a); ctx.globalAlpha = clamp(hp, 0, 1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-head, -head * 0.55); ctx.lineTo(-head, head * 0.55); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
}
// pop-in card with a label (master: text pop 0->110->100 in ~8 frames)
function card(ctx, x, y, w, h, txt, { fill = WHITE, border = INK, txtFill = INK, size = 50, p = 1, font = 'Baloo2', lw = 7, sub = null } = {}) {
  if (p <= 0) return;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  const s = 0.5 + 0.5 * p * (p > 1 ? 1 : 1);
  ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
  ctx.translate(-(x + w / 2), -(y + h / 2));
  fillRR(ctx, x, y, w, h, h / 2, fill, border, lw);
  text(ctx, txt, x + w / 2, y + h / 2 + (sub ? -8 : 0), { size, fill: txtFill, stroke: null, base: 'middle', font });
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + size * 0.75, { size: size * 0.52, fill: txtFill, stroke: null, base: 'middle', font: 'Nunito', weight: '900' });
  ctx.restore();
}

// ---------- bright 3-layer background ----------
function cloud(ctx, x, y, s, t, drift = 12) {
  const x2 = ((x + t * drift) % (W + 400)) - 200;
  ellipse(ctx, x2, y, 90 * s, 52 * s, 0, WHITE, null, 0);
  circle(ctx, x2 - 50 * s, y + 8 * s, 38 * s, WHITE);
  circle(ctx, x2 + 46 * s, y + 6 * s, 44 * s, WHITE);
  circle(ctx, x2 - 4 * s, y - 22 * s, 40 * s, WHITE);
  ellipse(ctx, x2, y + 26 * s, 70 * s, 18 * s, 0, '#DFECF7', null, 0);
}
function bg(ctx, t, cam, kind) {
  // layer 1: far gradient
  let g;
  if (kind === 'day') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, SKYBG); g.addColorStop(0.6, SKYBG2); g.addColorStop(1, '#F7FBFF');
  } else if (kind === 'cream') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FFF1D6'); g.addColorStop(0.6, CREAM); g.addColorStop(1, '#FFFBEF');
  } else {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#DFF1FF'); g.addColorStop(0.62, '#F2FAFF'); g.addColorStop(1, '#FFF7EA');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun glow (pale, bright)
  glow(ctx, 940 - cam.cx * 0.1, 190, 300, YELLOW, 0.28);
  circle(ctx, 940 - cam.cx * 0.1, 190, 74, YELLOW, ORANGE, 7);
  if (kind === 'cream') { // layer 2: light grid (lab)
    ctx.strokeStyle = 'rgba(212,196,160,0.35)'; ctx.lineWidth = 3;
    const off = (cam.cx * 0.35) % 120;
    for (let i = -1; i < 10; i++) { const x = i * 120 - off; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let j = 0; j < 17; j++) { ctx.beginPath(); ctx.moveTo(0, j * 120); ctx.lineTo(W, j * 120); ctx.stroke(); }
  } else { // layer 2: clouds w/ parallax
    cloud(ctx, 120 - cam.cx * 0.3, 300 + Math.sin(t * 0.4) * 8, 1.0, t, 10);
    cloud(ctx, 640 - cam.cx * 0.45, 620 + Math.cos(t * 0.33) * 10, 0.8, t, 14);
    cloud(ctx, 880 - cam.cx * 0.6, 1050, 1.1, t, 8);
    cloud(ctx, 40 - cam.cx * 0.5, 1450, 0.9, t, 12);
  }
  // layer 3: near doodads (little floating sparkles/stars, bright)
  for (let i = 0; i < 10; i++) {
    const bx = (rnd(i * 7.3) * W - cam.cx * 0.8 + W) % W;
    const by = rnd(i * 3.1) * H * 0.85 + 60 + Math.sin(t * (0.7 + rnd(i) * 0.6) + i) * 16;
    const r = 5 + rnd(i + 2) * 7;
    const a = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.1);
    ctx.globalAlpha = 0.35 + 0.4 * a;
    const c = [YELLOW, SKY, ORANGE, GREEN][i % 4];
    star(ctx, bx, by, r, c);
    ctx.globalAlpha = 1;
  }
}
function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.42 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// ---------- cartoon Earth / disc / slab (bright) ----------
function continents(ctx, cx, cy, r, rot = 0) {
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = GREEN;
  const blobs = [[-0.30, -0.32, 0.34], [0.20, -0.10, 0.28], [-0.06, 0.36, 0.24], [0.44, 0.30, 0.20]];
  blobs.forEach(([bx, by, br], i) => {
    const x2 = cx + Math.cos(rot + bx * 6) * r * ((bx + 1.2) * 0.55), y2 = cy + by * r;
    ellipse(ctx, x2, y2, r * br, r * br * 0.72, rot + i, GREEN, null, 0);
  });
  ctx.restore();
}
function earthToon(ctx, x, y, r, { rot = 0, face = null } = {}) {
  circle(ctx, x, y, r, SKY, INK, 8);
  continents(ctx, x, y, r, rot);
  // 2-tone shading (soft, bright)
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ellipse(ctx, x - r * 0.38, y - r * 0.42, r * 0.45, r * 0.3, -0.5, 'rgba(255,255,255,0.35)', null, 0);
  ctx.fillStyle = 'rgba(0,54,166,0.14)';
  ellipse(ctx, x + r * 0.42, y + r * 0.45, r * 0.75, r * 0.6, 0.4, 'rgba(0,57,166,0.16)', null, 0);
  ctx.restore();
  if (face) { // Globi-like face for cute earth moments
    circle(ctx, x - r * 0.28, y - r * 0.05, r * 0.13, WHITE, INK, 4);
    circle(ctx, x + r * 0.10, y - r * 0.05, r * 0.13, WHITE, INK, 4);
    circle(ctx, x - r * 0.26, y - r * 0.03, r * 0.055, INK, null, 0);
    circle(ctx, x + r * 0.12, y - r * 0.03, r * 0.055, INK, null, 0);
    ctx.beginPath(); ctx.arc(x - r * 0.08, y + r * 0.18, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  }
}
function discToon(ctx, cx, cy, rx, ry, { pulse = 0, thick = 26, rings = 3, u = 1 } = {}) {
  if (rx <= 1) return;
  // coin edge
  fillRR(ctx, cx - rx, cy - 4, rx * 2, thick, thick / 2, BROWN, INK, 6);
  ellipse(ctx, cx, cy, rx, ry, 0, '#A9713F', INK, 7);      // rim base
  ellipse(ctx, cx, cy, rx, ry, 0, GREEN, INK, 7);          // grass top
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ellipse(ctx, cx - rx * 0.2, cy - ry * 0.3, rx * 0.42, ry * 0.5, 0.3, '#4FCF85', null, 0);
  ellipse(ctx, cx + rx * 0.3, cy + ry * 0.15, rx * 0.34, ry * 0.5, -0.3, '#2F9E63', null, 0);
  ellipse(ctx, cx - rx * 0.45, cy + ry * 0.4, rx * 0.18, ry * 0.34, 0, '#4FCF85', null, 0);
  ctx.restore();
  for (let i = 1; i <= rings; i++) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * i / (rings + 0.5), ry * i / (rings + 0.5), 0, 0, Math.PI * 2);
    ctx.setLineDash([12, 16]); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,36,64,0.30)';
    ctx.stroke(); ctx.setLineDash([]);
  }
  const pp = 0.6 + 0.4 * Math.sin(pulse * 3);
  glow(ctx, cx, cy, Math.max(60, rx * 0.22) * (1 + 0.22 * pp), YELLOW, 0.55);
  circle(ctx, cx, cy, Math.max(15, rx * 0.06), YELLOW, INK, 5);
}
function slabSide(ctx, x, y, w, h, { tilt = 0 } = {}) {
  ctx.save();
  if (tilt) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(tilt); ctx.translate(-(x + w / 2), -(y + h / 2)); }
  fillRR(ctx, x, y, w, h, 22, '#B0713E', INK, 7);                 // soil
  fillRR(ctx, x + 10, y + h * 0.42, w - 20, h * 0.2, 10, '#93562B', null, 0); // layer
  fillRR(ctx, x + 10, y + h * 0.7, w - 20, h * 0.16, 10, '#C98A4F', null, 0);
  fillRR(ctx, x, y - 16, w, 34, 16, GREEN, INK, 7);               // grass top
  ctx.restore();
}

// ---------- MIA (fixed series character) ----------
// pose: idle|point|gasp|walk|hang|cheer|think | face: smile|gasp|grin|worried
function mia(ctx, x, y, s, { pose = 'idle', face = 'smile', t = 0, phase = 0, dir = 1, prog = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const breath = 1 + 0.02 * Math.sin(t * 2.6 + phase);
  const bounce = pose === 'walk' ? Math.abs(Math.sin(t * 9 + phase)) * 6 : 0;
  // blink (every 2-4 s)
  const bt = (t * 0.31 + phase * 0.13) % 1;
  const blink = (bt > 0.86 && bt < 0.93) ? 1 : 0;
  const lean = pose === 'walk' ? 0.16 : 0;
  ctx.rotate(lean + (pose === 'idle' ? Math.sin(t * 1.4 + phase) * 0.02 : 0));
  const legL = pose === 'walk' ? Math.sin(t * 9 + phase) * 0.55 : (pose === 'hang' ? 0.5 + Math.sin(t * 4) * 0.35 : 0.12);
  const legR = pose === 'walk' ? Math.sin(t * 9 + phase + Math.PI) * 0.55 : (pose === 'hang' ? 0.2 - Math.sin(t * 4) * 0.3 : -0.12);
  // legs + boots
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#31405E'; ctx.lineWidth = 13 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 86 * s); ctx.lineTo(-7 * s + Math.sin(legL) * 26 * s, 132 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9 * s, 86 * s); ctx.lineTo(9 * s + Math.sin(legR) * 26 * s, 132 * s); ctx.stroke();
  ellipse(ctx, -7 * s + Math.sin(legL) * 26 * s + 5 * s, 138 * s, 16 * s, 10 * s, 0, BROWN, INK, 5);
  ellipse(ctx, 9 * s + Math.sin(legR) * 26 * s + 5 * s, 138 * s, 16 * s, 10 * s, 0, BROWN, INK, 5);
  ctx.save(); ctx.scale(1, breath); ctx.translate(0, -bounce);
  // backpack (yellow, behind)
  fillRR(ctx, -34 * s, -10 * s, 26 * s, 56 * s, 12 * s, YELLOW, INK, 5);
  ctx.restore();
  // torso: green jacket w/ zipper
  ctx.save(); ctx.scale(1, breath); ctx.translate(0, -bounce);
  fillRR(ctx, -26 * s, -6 * s, 52 * s, 96 * s, 22 * s, GREEN, INK, 7);
  ctx.strokeStyle = '#2F9E63'; ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(0, 86 * s); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5 * s;
  ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(0, 86 * s); ctx.stroke();
  // arms
  const armSet = {
    idle: [[-0.5, 60], [0.5, 60]],
    point: [[-0.55, 62], [-1.35, 30]],
    gasp: [[-2.4, 30], [2.4, 30]],
    cheer: [[-2.5, 26], [2.5, 26]],
    walk: [[-0.4 + Math.sin(t * 9 + phase) * 0.5, 56], [0.4 - Math.sin(t * 9 + phase) * 0.5, 56]],
    hang: [[-2.95, 88], [-2.75, 92]],
    think: [[-1.9, 40], [0.55, 58]],
    measure: [[-0.9, 46], [1.05, 40]],
  }[pose] || [[-0.5, 60], [0.5, 60]];
  armSet.forEach(([a, len], i) => {
    const ax = i === 0 ? -18 * s : 18 * s;
    ctx.save(); ctx.translate(ax, 8 * s); ctx.rotate(a * dir * dir); // keep angles in local space
    ctx.strokeStyle = GREEN; ctx.lineWidth = 14 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len * s); ctx.stroke();
    circle(ctx, 0, len * s + 6 * s, 9.5 * s, SKIN, INK, 4);   // mitten hand
    if (pose === 'point' && i === 1) { // index finger
      ctx.strokeStyle = SKIN; ctx.lineWidth = 7 * s;
      ctx.beginPath(); ctx.moveTo(0, len * s + 6 * s); ctx.lineTo(0, (len + 16) * s); ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
  // head
  const hy = -34 * s * breath - bounce;
  ctx.save(); ctx.translate(0, hy); ctx.scale(breath, breath);
  // ponytail (behind, delayed sway)
  ctx.save(); ctx.translate(-16 * s, -30 * s); ctx.rotate(0.5 + Math.sin(t * 2.2 - 0.5 + phase) * 0.28);
  ctx.strokeStyle = HAIR; ctx.lineWidth = 17 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6 * s, 30 * s, 10 * s, 58 * s); ctx.stroke();
  ctx.restore();
  circle(ctx, 0, 0, 34 * s, SKIN, INK, 7);                       // head
  // hair fringe
  ctx.beginPath(); ctx.arc(0, -6 * s, 33 * s, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fillStyle = HAIR; ctx.fill();
  ellipse(ctx, 20 * s, -16 * s, 12 * s, 9 * s, 0.5, HAIR, null, 0);
  // cap (red w/ white star)
  ctx.beginPath(); ctx.arc(0, -10 * s, 30 * s, Math.PI, Math.PI * 2);
  ctx.fillStyle = RED; ctx.fill();
  ctx.lineWidth = 6 * s; ctx.strokeStyle = INK; ctx.stroke();
  fillRR(ctx, 8 * s, -14 * s, 30 * s, 10 * s, 5 * s, RED, INK, 5); // visor
  star(ctx, -2 * s, -24 * s, 9 * s, WHITE);
  // eyes
  const ey = 2 * s;
  if (blink) {
    ctx.strokeStyle = INK; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(2 * s, ey); ctx.lineTo(13 * s, ey); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20 * s, ey); ctx.lineTo(31 * s, ey); ctx.stroke();
  } else {
    circle(ctx, 8 * s, ey, 8.5 * s, WHITE, INK, 3.5);
    circle(ctx, 25 * s, ey, 8.5 * s, WHITE, INK, 3.5);
    circle(ctx, 9 * s, ey + 1 * s, 4.6 * s, '#5B3A1E', null, 0);
    circle(ctx, 26 * s, ey + 1 * s, 4.6 * s, '#5B3A1E', null, 0);
    circle(ctx, 10 * s, ey - 1 * s, 1.8 * s, WHITE, null, 0);
    circle(ctx, 27 * s, ey - 1 * s, 1.8 * s, WHITE, null, 0);
  }
  // brows (expressive)
  ctx.strokeStyle = HAIR; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
  const bup = face === 'gasp' ? -7 * s : face === 'worried' ? -2 * s : -4 * s;
  const btw = face === 'worried' ? 3 * s : 0;
  ctx.beginPath(); ctx.moveTo(2 * s, ey - 12 * s + bup + btw); ctx.lineTo(13 * s, ey - 13 * s + bup - btw); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(19 * s, ey - 13 * s + bup - btw); ctx.lineTo(30 * s, ey - 12 * s + bup + btw); ctx.stroke();
  // mouth
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5 * s;
  if (face === 'gasp') ellipse(ctx, 17 * s, 16 * s, 7 * s, 9 * s, 0, '#7C2E23', INK, 3.5);
  else if (face === 'grin') { ctx.beginPath(); ctx.arc(17 * s, 12 * s, 10 * s, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
  else if (face === 'worried') { ctx.beginPath(); ctx.arc(17 * s, 20 * s, 7 * s, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(17 * s, 10 * s, 9 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}

// ---------- GLOBI (fixed series character) ----------
function globi(ctx, x, y, s, { mood = 'happy', t = 0, phase = 0, faceCam = true } = {}) {
  const bob = Math.sin(t * 1.6 + phase) * 12;
  const shiver = mood === 'dizzy' ? Math.sin(t * 22) * 4 : 0;
  const sq = 1 + 0.05 * Math.sin(t * 2.1 + phase + 0.8);
  ctx.save(); ctx.translate(x + shiver, y + bob);
  const bt = (t * 0.31 + phase * 0.13) % 1;
  const blink = (bt > 0.8 && bt < 0.87) ? 1 : 0;
  ctx.save(); ctx.scale(2 - sq, sq);
  circle(ctx, 0, 0, 52 * s, SKY, INK, 7);
  // continents
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 49 * s, 0, Math.PI * 2); ctx.clip();
  ellipse(ctx, -24 * s, -22 * s, 20 * s, 14 * s, 0.4, GREEN, null, 0);
  ellipse(ctx, 22 * s, 14 * s, 17 * s, 12 * s, -0.4, GREEN, null, 0);
  ellipse(ctx, -14 * s, 26 * s, 12 * s, 9 * s, 0, GREEN, null, 0);
  ellipse(ctx, -18 * s, -18 * s, 20 * s, 12 * s, -0.5, 'rgba(255,255,255,0.35)', null, 0);
  ctx.restore();
  // face
  const mx = 10 * s, my = -6 * s;
  if (mood === 'dizzy') {
    ctx.strokeStyle = INK; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.arc(mx - 12 * s, my, 7 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx + 10 * s, my, 7 * s, 0, Math.PI * 2); ctx.stroke();
  } else if (blink) {
    ctx.strokeStyle = INK; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(mx - 18 * s, my); ctx.lineTo(mx - 6 * s, my); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx + 4 * s, my); ctx.lineTo(mx + 16 * s, my); ctx.stroke();
  } else {
    circle(ctx, mx - 12 * s, my, 11 * s, WHITE, INK, 4);
    circle(ctx, mx + 10 * s, my, 11 * s, WHITE, INK, 4);
    const px = mood === 'scared' ? 0 : 2 * s;
    circle(ctx, mx - 12 * s + px, my + 2 * s, 5 * s, INK, null, 0);
    circle(ctx, mx + 10 * s + px, my + 2 * s, 5 * s, INK, null, 0);
  }
  // mouth
  if (mood === 'scared') ellipse(ctx, 6 * s, 20 * s, 9 * s, 11 * s, 0, '#7C2E23', INK, 3.5);
  else if (mood === 'dizzy') ellipse(ctx, 6 * s, 22 * s, 6 * s, 7 * s, 0, '#7C2E23', INK, 3.5);
  else { ctx.beginPath(); ctx.arc(4 * s, 12 * s, 14 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 5 * s; ctx.strokeStyle = INK; ctx.stroke(); }
  // sweat drop
  if (mood === 'sweat' || mood === 'scared') {
    const dy = (t * 60) % 40;
    ctx.globalAlpha = 0.9;
    ellipse(ctx, 40 * s, -18 * s + dy, 6 * s, 9 * s, 0.3, '#AEE6FF', INK, 3);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.restore();
}

// ---------- generic cartoon people (coherent, no real likeness) ----------
function person(ctx, x, y, s, { rot = 0, shirt = RED, skin = SKIN, t = 0, i = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const br = 1 + 0.02 * Math.sin(t * 2.4 + i);
  ctx.save(); ctx.scale(1, br);
  ctx.strokeStyle = '#31405E'; ctx.lineWidth = 8 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4 * s, 22 * s); ctx.lineTo(-6 * s, 38 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 * s, 22 * s); ctx.lineTo(6 * s, 38 * s); ctx.stroke();
  fillRR(ctx, -10 * s, -2 * s, 20 * s, 28 * s, 9 * s, shirt, INK, 4.5);
  circle(ctx, 0, -14 * s, 12 * s, skin, INK, 4.5);
  circle(ctx, -4 * s, -15 * s, 2.2 * s, INK, null, 0);
  circle(ctx, 4 * s, -15 * s, 2.2 * s, INK, null, 0);
  ctx.beginPath(); ctx.arc(0, -10 * s, 4.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 2.5 * s; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore(); ctx.restore();
}

// ---------- word-by-word subtitles ----------
function drawSubs(ctx, t) {
  let cur = null;
  for (const s of SHOTS) for (const c of s.captions) if (t >= c.t0 && t < c.t1) cur = c;
  if (!cur) return;
  const SIZE = 124;
  const words = cur.words.map(w => ({ ...w, width: measure(ctx, w.w, SIZE, 'Baloo2') }));
  // wrap into ≤2 lines
  const lines = [[]]; let lw2 = 0;
  const MAXW = 950;
  for (const w of words) {
    if (lines[lines.length - 1].length && lw2 + w.width + 34 > MAXW) { lines.push([w]); lw2 = w.width; }
    else { lines[lines.length - 1].push(w); lw2 += w.width + 34; }
  }
  const gpop = eout(seg(t - cur.t0, 0, 0.14));
  ctx.save();
  ctx.translate(W / 2, 1652);
  ctx.globalAlpha = gpop;
  let wordIdx = 0;
  const flat = words;
  let ci = 0; for (let i = 0; i < flat.length; i++) if (t >= flat[i].t0) ci = i;
  const lineH = SIZE * 1.12;
  const y0 = -((lines.length - 1) * lineH) / 2 + 60;
  lines.forEach((line, li) => {
    const total = line.reduce((a, w) => a + w.width, 0) + 34 * (line.length - 1);
    let x = -total / 2;
    const y = y0 + li * lineH;
    for (const w of line) {
      const wx = x + w.width / 2;
      const isCur = flat[ci] === w;
      ctx.save();
      ctx.translate(wx, y);
      if (isCur) {
        const p2 = eback(seg(t, w.t0, w.t0 + 0.26));
        ctx.scale(1 + 0.13 * p2, 1 + 0.13 * p2);
        text(ctx, w.w, 0, 0, { size: SIZE, fill: WHITE, stroke: INK, sw: 15, base: 'middle', font: 'Baloo2' });
      } else {
        ctx.globalAlpha = gpop * (t < w.t0 ? 0.55 : 1);
        text(ctx, w.w, 0, 0, { size: SIZE, fill: WHITE, stroke: INK, sw: 13, base: 'middle', font: 'Baloo2' });
      }
      ctx.restore();
      x += w.width + 34;
      wordIdx++;
    }
  });
  ctx.restore();
}

// ---------- impacts: flash / shake / particles / confetti ----------
const IMPACTS = [
  { at: S.G1.start + 1.25, x: 540, y: 780, n: 14 },
  { at: EV.hit_P1, x: 950, y: 930, n: 16 },
  { at: EV.punch_P2, x: 700, y: 830, n: 14 },
  { at: EV.escape_G9, x: 700, y: 900, n: 12 },
];
function drawFlash(ctx, t) {
  for (const im of IMPACTS) {
    const d = t - im.at;
    if (d >= 0 && d < 2 / FPS) { ctx.globalAlpha = 0.85; ctx.fillStyle = WHITE; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
}
function drawParticles(ctx, t) {
  for (const im of IMPACTS) {
    const d = t - im.at;
    if (d < 0 || d > 0.6) continue;
    const p = d / 0.6;
    for (let i = 0; i < im.n; i++) {
      const a = rnd(i * 3.3 + im.at) * Math.PI * 2;
      const v = 160 + rnd(i + 9) * 260;
      const x = im.x + Math.cos(a) * v * p;
      const y = im.y + Math.sin(a) * v * p * 0.9 + 380 * p * p;
      const r = (5 + rnd(i + 4) * 7) * (1 - p * 0.6);
      ctx.globalAlpha = 1 - p;
      circle(ctx, x, y, r, [RED, YELLOW, SKY, WHITE, ORANGE][i % 5], INK, 3);
      ctx.globalAlpha = 1;
    }
  }
  // confetti at loop celebration
  const dc = t - (S.G10.start + 0.45);
  if (dc > 0 && dc < 1.7) {
    const p = dc / 1.7;
    for (let i = 0; i < 44; i++) {
      const x = rnd(i * 5.1) * W + Math.sin(t * 2 + i) * 24;
      const y = (rnd(i * 2.7) * 400 + 200) + p * (900 + rnd(i) * 600);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 4 + i);
      ctx.globalAlpha = clamp(2 - p * 2.4, 0, 1);
      ctx.fillStyle = [RED, YELLOW, SKY, GREEN, ORANGE, VIOLET][i % 6];
      ctx.fillRect(-9, -5, 18, 10); ctx.restore(); ctx.globalAlpha = 1;
    }
  }
}
function shakeOf(t) {
  let sx = 0, sy = 0;
  for (const im of IMPACTS) {
    const d = t - im.at;
    if (d >= 0 && d < 0.2) {
      const k = (1 - d / 0.2) * 13;
      sx += (rnd(Math.floor(t * 60) + im.at) - 0.5) * 2 * k;
      sy += (rnd(Math.floor(t * 60) + im.at + 7) - 0.5) * 2 * k;
    }
  }
  return [sx, sy];
}
function whipPan(ctx, u) { // 0.2 s streaks at shot entry
  if (u > 0.2) return 0;
  const k = 1 - eout(seg(u, 0, 0.2));
  ctx.save(); ctx.globalAlpha = 0.5 * k;
  for (let i = 0; i < 7; i++) {
    const y = (0.12 + 0.13 * i) * H + (rnd(i) - 0.5) * 60;
    ctx.fillStyle = i % 2 ? WHITE : SKY;
    ctx.fillRect(-60, y, W * 0.5 * k + 120, 16 + rnd(i + 3) * 18);
  }
  ctx.restore();
  return k * 300;
}
function sweepGlobes(ctx, u) { // thematic 0.3 s sweep: little globes roll across
  if (u > 0.32) return;
  const p = seg(u, 0, 0.32);
  for (let i = 0; i < 5; i++) {
    const x = -140 + (p * (W + 300)) + i * 190;
    const y = 500 + i * 220 + Math.sin(p * 9 + i) * 30;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p * 8 + i);
    circle(ctx, 0, 0, 34, SKY, INK, 6);
    ellipse(ctx, 8, -6, 13, 9, 0.4, GREEN, null, 0);
    ctx.restore();
  }
}

// ---------- label from guion ----------
function label(ctx, txt, x, y, { size = 54, fill = WHITE, stroke = INK, glowC = null, font = 'Baloo2', p = 1 } = {}) {
  if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y);
  const k = 0.85 + 0.15 * p;
  ctx.scale(k, k); ctx.globalAlpha = clamp(p, 0, 1);
  text(ctx, txt, 0, 0, { size, fill, stroke, sw: 10, font, glowColor: glowC });
  ctx.restore();
}

// ---------- scenes ----------
function drawShot(ctx, id, u, t) {
  switch (id) {
    case 'G1': {
      // hook: bright sky, toon Earth, stamp slam, Mia gasps, Globi sweats
      earthToon(ctx, 540, 880, 270, { rot: t * 0.05 });
      cloud(ctx, 150, 620, 0.8, t, 10); cloud(ctx, 860, 1120, 0.9, t, 14);
      // stamp: anticipation hover -> slam onto the planet at u 1.25
      const sq1 = clamp(1 - (u - 1.25) * 5, 0, 1);
      let sy2 = 560, sc = 1, rot = -0.14;
      if (u < 1.25) { const rise = eout(seg(u, 0.9, 1.25)); sy2 = lerp(640, 560, rise); sc = 1 + 0.15 * rise; }
      else { const drop = eout(seg(u, 1.25, 1.35)); sy2 = lerp(560, 740, drop); sc = 1 - 0.12 * sq1; rot = -0.14 + 0.10 * sq1; }
      ctx.save(); ctx.translate(540, sy2); ctx.rotate(rot); ctx.scale(sc, sc);
      fillRR(ctx, -190, -90, 380, 180, 28, RED, INK, 10);
      fillRR(ctx, -172, -72, 344, 144, 20, null, WHITE, 7);
      text(ctx, '¿PLANA?', 0, 0, { size: 96, fill: WHITE, stroke: null, base: 'middle' });
      ctx.restore();
      if (u < 1.25) { // drop guide dashes
        ctx.setLineDash([14, 14]); ctx.strokeStyle = 'rgba(213,43,30,0.5)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(540, 160); ctx.lineTo(540, sy2 - 110); ctx.stroke(); ctx.setLineDash([]);
      }
      label(ctx, '¿Y SI LA TIERRA', 540, 220, { size: 88, fill: WHITE, glowC: 'rgba(93,184,255,0.7)', p: 1 });
      label(ctx, 'FUERA PLANA?', 540, 330, { size: 96, fill: RED, glowC: 'rgba(213,43,30,0.5)', p: 1 });
      if (u > 3.4) card(ctx, 250, 1420, 600, 110, 'SERÍA LA GRAVEDAD', { fill: YELLOW, txtFill: INK, size: 50, p: pop(u, 3.4) });
      mia(ctx, 165, 1490, 1.45, { pose: u > 1.3 ? 'point' : 'gasp', face: u > 1.3 ? 'grin' : 'gasp', t, phase: 0, dir: 1 });
      globi(ctx, 900, 1360, 1.3, { mood: u > 2.3 ? 'sweat' : 'happy', t, phase: 2.2 });
      break;
    }
    case 'G2': {
      // gravity pulls to the center: toon people on sphere, arrows to center; mini-disc compare
      const ex = 400, ey = 880, er = 280;
      earthToon(ctx, ex, ey, er, { rot: 0.4 });
      const pts = [[400, 560], [140, 780], [400, 1180], [668, 660]];
      pts.forEach(([px, py], i) => {
        const a = Math.atan2(ey - py, ex - px);
        person(ctx, px, py, 1.5, { rot: a + Math.PI / 2, shirt: [RED, GREEN, VIOLET, ORANGE][i], skin: [SKIN, '#C68642', '#FFD9A8', '#8C5A34'][i], t, i });
        const pp = eout(seg(u, 1.5 + i * 0.5, 2.4 + i * 0.5));
        if (pp > 0) arrow(ctx, px, py, ex, ey, { color: BLUE, lw: 10, p: pp, glowC: BLUE });
      });
      glow(ctx, ex, ey, 70, YELLOW, 0.55);
      circle(ctx, ex, ey, 28, YELLOW, INK, 5);
      if (u > 4.3) { // mini flat disc: same arrows to its center
        const p = pop(u, 4.3);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        discToon(ctx, 800, 1330, 200 * p, 66 * p, { pulse: u, thick: 20, rings: 2 });
        arrow(ctx, 800, 1330 - 90 * p, 800, 1330, { color: BLUE, lw: 9, p: 1, glowC: BLUE });
        ctx.restore();
      }
      if (u > 4.75) card(ctx, 240, 1440, 600, 110, 'ABAJO = AL CENTRO', { fill: WHITE, border: BLUE, txtFill: BLUE, size: 52, p: pop(u, 4.75) });
      label(ctx, 'TIRA HACIA EL CENTRO', 540, 230, { size: 60, fill: WHITE, glowC: 'rgba(0,57,166,0.5)', p: pop(u, 0.15) });
      mia(ctx, 150, 1460, 0.95, { pose: 'idle', face: 'smile', t, phase: 1.1, dir: 1 });
      globi(ctx, 950, 420, 0.8, { mood: 'happy', t, phase: 0.6 });
      break;
    }
    case 'G3': {
      // DEBATE: big flat disc, single center; blinking buttons + comment bubbles
      const cx = 540, cy = 900;
      const grow = eout(seg(u, 0.12, 1.0));
      discToon(ctx, cx, cy, 430 * grow, 150 * grow, { pulse: u, thick: 30, u });
      // rim->center arrows, sequential
      [[cx - 380, cy - 60], [cx + 380, cy - 60], [cx - 260, cy + 100], [cx + 260, cy + 100]].forEach(([ax, ay], i) => {
        const pp = eout(seg(u, 0.9 + i * 0.4, 1.7 + i * 0.4));
        if (pp > 0) arrow(ctx, ax, ay, cx, cy, { color: RED, lw: 9, p: pp, glowC: RED });
      });
      if (u > 1.6) label(ctx, 'BORDE', cx + 430, cy - 190, { size: 46, fill: RED, p: pop(u, 1.6) });
      if (u > 2.3) card(ctx, cx - 300, cy - 56, 600, 112, 'UN ÚNICO CENTRO', { fill: WHITE, border: GREEN, txtFill: GREEN, size: 54, p: pop(u, 2.3) });
      // debate buttons (blink alternately)
      if (u > 2.1) {
        const p = pop(u, 2.1);
        const blinkA = 1 + 0.07 * Math.sin(u * 6.2), blinkB = 1 + 0.07 * Math.sin(u * 6.2 + Math.PI);
        ctx.save(); ctx.translate(300, 1480); ctx.scale(blinkA, blinkA);
        card(ctx, -210, -58, 420, 116, '¿PLANA?', { fill: RED, txtFill: WHITE, size: 56, p });
        ctx.restore();
        ctx.save(); ctx.translate(780, 1480); ctx.scale(blinkB, blinkB);
        card(ctx, -210, -58, 420, 116, '¿REDONDA?', { fill: BLUE, txtFill: WHITE, size: 56, p });
        ctx.restore();
      }
      // comment bubbles flying
      if (u > 3.2) bubble(ctx, 180 + Math.sin(u * 2) * 12, 1180, 0.9, pop(u, 3.2), '¿…?');
      if (u > 3.95) bubble(ctx, 920 + Math.cos(u * 2) * 12, 1150, 0.85, pop(u, 3.95), '¡…!');
      mia(ctx, 950, 1540, 0.95, { pose: 'think', face: 'worried', t, phase: 0.5, dir: -1 });
      globi(ctx, 150, 1330, 0.85, { mood: 'scared', t, phase: 3.0 });
      label(ctx, 'UN DISCO NO FUNCIONA ASÍ', 540, 240, { size: 56, fill: WHITE, glowC: 'rgba(61,190,122,0.55)', p: pop(u, 0.15) });
      break;
    }
    case 'G4': {
      // side view: slab, walk to the edge, diagonal gravity
      slabSide(ctx, 90, 1000, 920, 260);
      circle(ctx, 770, 1120, 26, YELLOW, INK, 5);
      glow(ctx, 770, 1120, 90, YELLOW, 0.5);
      label(ctx, 'CENTRO', 770, 1350, { size: 40, fill: ORANGE, font: 'Nunito', p: 1 });
      label(ctx, 'BORDE', 130, 1350, { size: 40, fill: RED, font: 'Nunito', p: 1 });
      const ax = lerp(760, 210, eo(seg(u, 0.5, 4.6)));
      const lean = lerp(0.12, 0.5, seg(u, 0.5, 4.6));
      mia(ctx, ax, 962, 1.0, { pose: 'walk', face: 'worried', t, phase: 0, dir: -1 });
      const ap = eout(seg(u, 0.9, 1.7));
      if (ap > 0) arrow(ctx, ax - 20, 980, 770, 1120, { color: BLUE, lw: 10, p: ap, glowC: BLUE });
      if (u > 2.6) label(ctx, 'EN DIAGONAL', (ax + 770) / 2 + 70, (962 + 1120) / 2 - 60, { size: 44, fill: ORANGE, font: 'Nunito', p: pop(u, 2.6) });
      // ghost arrows on the surface steepening
      [600, 440, 330].forEach((gx, i) => {
        ctx.globalAlpha = 0.25;
        arrow(ctx, gx, 990, gx + 40, 1075, { color: TEAL, lw: 7, p: 1 });
        ctx.globalAlpha = 1;
      });
      label(ctx, 'EL «ABAJO» CAMBIA', 540, 250, { size: 58, fill: WHITE, glowC: 'rgba(47,168,196,0.5)', p: pop(u, 0.15) });
      globi(ctx, lerp(880, 420, eo(seg(u, 0.6, 4.8))), 780, 0.75, { mood: u > 4 ? 'dizzy' : 'happy', t, phase: 1.4 });
      break;
    }
    case 'G5': {
      // steepening slope, grab the lip at hit_P1, hang with space at the side
      const hitU = EV.hit_P1 - S.G5.start;
      const rotW = eo(seg(u, hitU - 0.15, hitU + 1.0)) * -0.16;
      ctx.save();
      if (rotW) { ctx.translate(190, 1000); ctx.rotate(rotW); ctx.translate(-190, -1000); }
      const tilt = lerp(0.05, 0.42, seg(u, 0, hitU));
      slabSide(ctx, 90, 1000, 920, 260, { tilt });
      circle(ctx, 770, 1120, 26, YELLOW, INK, 5);
      glow(ctx, 770, 1120, 100, YELLOW, 0.45);
      label(ctx, 'CENTRO', 770, 1350, { size: 38, fill: ORANGE, font: 'Nunito' });
      if (u < hitU) {
        const wp = seg(u, 0.3, hitU);
        const ax = lerp(700, 830, wp);
        const ay = 1000 - 16 - wp * 260;   // climbs the slope toward the lip
        mia(ctx, ax, ay, 1.0, { pose: 'walk', face: 'worried', t, phase: 0.2, dir: 1 });
        arrow(ctx, ax, ay + 30, 770, 1120, { color: BLUE, lw: 9, p: 1, glowC: BLUE });
        [0.9, 2.1, 3.3, 4.4].forEach((uu) => {   // slope angle marks
          const mx = lerp(720, 800, uu / hitU), my = 984 - (uu / hitU) * 260;
          label(ctx, `${Math.round(lerp(6, 34, uu / hitU))}°`, mx + 60, my + 40, { size: 34, fill: ORANGE, font: 'Nunito', p: pop(u, uu) });
        });
      }
      ctx.restore();
      if (u >= hitU) {
        // hanging from the rotated lip (drawn outside the world rotation)
        mia(ctx, 995, 1160, 1.05, { pose: 'hang', face: 'gasp', t, phase: 0.3, dir: -1 });
        arrow(ctx, 975, 1070, 770, 1120, { color: BLUE, lw: 11, p: 1, glowC: BLUE });
        if (u > hitU + 0.6) card(ctx, 170, 1330, 740, 116, 'COLGARÍAS DEL BORDE', { fill: YELLOW, txtFill: INK, size: 50, p: pop(u, hitU + 0.6) });
        if (u > hitU + 1.4) label(ctx, 'EL ESPACIO, DE LADO', 540, 200, { size: 44, fill: TEAL, font: 'Nunito', p: pop(u, hitU + 1.4) });
      } else {
        label(ctx, 'CADA VEZ MÁS EMPINADA', 540, 300, { size: 52, fill: WHITE, glowC: 'rgba(244,163,64,0.55)', p: pop(u, 0.5) });
      }
      globi(ctx, u < hitU ? 200 : 940, u < hitU ? 700 : 760, 0.8, { mood: u > hitU - 1 ? 'scared' : 'happy', t, phase: 2.0 });
      break;
    }
    case 'G6': {
      // micro-hook + ruler + equal bars + odometer 1000 km (push-in = the one camera move)
      label(ctx, 'HAY OTRO DETALLE', 540, 240, { size: 60, fill: YELLOW, glowC: 'rgba(255,210,63,0.6)', p: pop(u, 0.12) });
      // ruler draws in from top
      const rp = eout(seg(u, 0.5, 1.6));
      const ry0 = 420, ry1 = 1240;
      ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(240, ry0); ctx.lineTo(240, lerp(ry0, ry1, rp)); ctx.stroke();
      [['1 M', 0.0], ['10 KM', 0.42], ['1000 KM', 0.9]].forEach(([txt, f], i) => {
        if (rp > f) {
          ctx.strokeStyle = INK; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(240, lerp(ry0, ry1, f)); ctx.lineTo(310, lerp(ry0, ry1, f)); ctx.stroke();
          label(ctx, txt, 330, lerp(ry0, ry1, f) + 10, { size: 36, fill: INK, stroke: null, font: 'Nunito', p: pop(u, 0.6 + i * 0.45) });
        }
      });
      // odometer 0 -> 1000 km
      if (u > 1.2 && u < 3.0) {
        const k = Math.floor(eo(seg(u, 1.2, 2.9)) * 1000 / 100) * 100;
        label(ctx, `${k} KM`, 700, 560, { size: 120, fill: ORANGE, glowC: 'rgba(244,163,64,0.6)', p: 1 });
      } else if (u >= 3.0) label(ctx, '1000 KM', 700, 560, { size: 120, fill: ORANGE, glowC: 'rgba(244,163,64,0.6)', p: 1 });
      // two force bars grow to equal height (overshoot)
      const bh = 420 * eback(seg(u, 3.2, 4.3));
      const by = 1250;
      fillRR(ctx, 480, by - bh, 120, bh, 24, SKY, INK, 7);
      fillRR(ctx, 660, by - bh, 120, bh, 24, GREEN, INK, 7);
      fillRR(ctx, 470, by, 320, 26, 12, '#D9C9A8', INK, 5);
      label(ctx, '1 M', 540, by + 80, { size: 38, fill: INK, stroke: null, font: 'Nunito' });
      label(ctx, '1000 KM', 720, by + 80, { size: 38, fill: INK, stroke: null, font: 'Nunito' });
      if (u > 4.5) card(ctx, 620, 690, 320, 110, 'IGUAL', { fill: YELLOW, txtFill: INK, size: 62, p: pop(u, 4.5) });
      // small disc under
      discToon(ctx, 620, 1420, 230 * eout(seg(u, 0.2, 1.0)), 74 * eout(seg(u, 0.2, 1.0)), { pulse: u, thick: 18, rings: 2 });
      mia(ctx, 150, 1460, 0.9, { pose: 'measure', face: 'smile', t, phase: 0.9, dir: 1 });
      globi(ctx, 950, 1350, 0.75, { mood: 'excited' === 'x' ? 'happy' : 'happy', t, phase: 2.8 });
      break;
    }
    case 'G7': {
      // two cards: sphere falls with r², flat barely changes; punch stamp; warning
      const ax = 90, ay = 560, aw = 420, ah = 560;
      const bx = 570, by2 = 560;
      // left card: planeta redondo
      fillRR(ctx, ax, ay, aw, ah, 30, WHITE, BLUE, 9);
      label(ctx, 'PLANETA REDONDO', ax + aw / 2, ay + 64, { size: 36, fill: BLUE, stroke: null, font: 'Nunito', p: pop(u, 0.35) });
      earthToon(ctx, ax + 120, ay + 190, 62, { rot: 0.3 });
      // falling curve r²
      const cp = eout(seg(u, 0.9, 2.2));
      ctx.strokeStyle = BLUE; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 40 * cp; i++) {
        const f = i / 40, xx = ax + 230 + f * 150, yy = ay + 150 + 330 * f * f;
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      if (u > 1.9) label(ctx, 'CAE CON r²', ax + 320, ay + 520, { size: 40, fill: BLUE, font: 'Nunito', p: pop(u, 1.9) });
      // right card: disco
      fillRR(ctx, bx, by2, aw, ah, 30, WHITE, GREEN, 9);
      label(ctx, 'DISCO', bx + aw / 2, by2 + 64, { size: 36, fill: GREEN, stroke: null, font: 'Nunito', p: pop(u, 0.55) });
      discToon(ctx, bx + 120, by2 + 190, 74, 26, { pulse: u, thick: 12, rings: 1 });
      const fp = eout(seg(u, 1.3, 2.4));
      ctx.strokeStyle = GREEN; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx + 230, by2 + 190); ctx.lineTo(bx + 230 + 150 * fp, by2 + 200); ctx.stroke();
      if (EV.punch_P2 - S.G7.start >= 0) {
        const pu = EV.punch_P2 - S.G7.start;
        if (u > pu) { // stamp slam on disco card
          const sq = Math.max(0, 1 - (u - pu) * 5);
          ctx.save(); ctx.translate(bx + aw / 2, by2 + ah / 2); ctx.rotate(-0.12 + 0.06 * sq); ctx.scale(1 - 0.08 * sq, 1 - 0.08 * sq);
          fillRR(ctx, -195, -78, 390, 156, 26, ORANGE, INK, 10);
          text(ctx, 'CASI NO CAMBIA', 0, 0, { size: 52, fill: WHITE, stroke: null, base: 'middle' });
          ctx.restore();
        } else if (u > pu - 0.5) {
          const rise = eout(seg(u, pu - 0.5, pu));
          ctx.save(); ctx.globalAlpha = rise; ctx.translate(0, -160 * (1 - rise));
          ctx.rotate(-0.12);
          fillRR(ctx, bx + aw / 2 - 195, by2 + ah / 2 - 78, 390, 156, 26, ORANGE, INK, 10);
          text(ctx, 'CASI NO CAMBIA', bx + aw / 2, by2 + ah / 2, { size: 52, fill: WHITE, stroke: null, base: 'middle' });
          ctx.restore();
        }
      }
      if (u > 6.5) { // warning: orbits would break
        const p = pop(u, 6.5);
        const wob = Math.sin(u * 9) * 0.03;
        ctx.save(); ctx.translate(540, 1400); ctx.rotate(wob);
        fillRR(ctx, -430, -70, 860, 140, 70, RED, INK, 10);
        text(ctx, 'ROMPERÍA LAS ÓRBITAS', 0, 0, { size: 52, fill: WHITE, stroke: null, base: 'middle' });
        ctx.restore();
      }
      mia(ctx, 120, 1460, 0.9, { pose: 'point', face: 'worried', t, phase: 0.3, dir: 1 });
      globi(ctx, 950, 1240, 0.8, { mood: u > 6.5 ? 'scared' : 'happy', t, phase: 1.7 });
      break;
    }
    case 'G8': {
      const swU = EV.switch_G8 - S.G8.start;
      if (u < swU) {
        // sphere: bright planet arc from below, clouds, push-out
        const zoom = lerp(1.10, 1.0, eo(seg(u, 0.2, 4.2)));
        ctx.save(); ctx.translate(540, 960); ctx.scale(zoom, zoom); ctx.translate(-540, -960);
        circle(ctx, 540, 2450, 1600, SKY, INK, 10);
        ctx.save(); ctx.beginPath(); ctx.arc(540, 2450, 1600, 0, Math.PI * 2); ctx.clip();
        ellipse(ctx, 200, 1050, 260, 60, 0, '#4FCF85', null, 0);
        ellipse(ctx, 760, 980, 300, 70, -0.1, '#2F9E63', null, 0);
        ellipse(ctx, 420, 880, 180, 46, 0.2, '#4FCF85', null, 0);
        ctx.restore();
        cloud(ctx, 200, 640, 0.9, t, 12); cloud(ctx, 800, 540, 0.8, t, 9); cloud(ctx, 480, 380, 1.0, t, 14);
        label(ctx, 'SOBRE UNA ESFERA', 540, 200, { size: 56, fill: WHITE, glowC: 'rgba(93,184,255,0.6)', p: pop(u, 0.15) });
        label(ctx, 'SE CURVA', 540, 300, { size: 66, fill: BLUE, p: pop(u, 0.3) });
        label(ctx, 'EL HORIZONTE', 540, 390, { size: 44, fill: TEAL, font: 'Nunito', p: pop(u, 0.45) });
        ctx.restore();
        mia(ctx, 150, 1460, 0.9, { pose: 'point', face: 'gasp', t, phase: 0.4, dir: 1 });
        globi(ctx, 930, 380, 0.85, { mood: 'excited' === 'x' ? 'happy' : 'happy', t, phase: 0.2 });
      } else {
        // disc: flat edge line, space at the side
        const p = eout(seg(u, swU, swU + 0.5));
        ctx.save(); ctx.globalAlpha = p;
        const gy = 980;
        fillRR(ctx, 40, gy, 740, 260, 22, '#B0713E', INK, 8);
        fillRR(ctx, 40, gy - 16, 740, 34, 16, GREEN, INK, 7);
        // the lip (edge wall at the right end)
        fillRR(ctx, 716, gy - 270, 64, 288, 14, '#B0713E', INK, 8);
        fillRR(ctx, 716, gy - 270, 64, 30, 14, GREEN, INK, 6);
        label(ctx, 'BORDE', 748, gy - 310, { size: 40, fill: RED, p: pop(u, swU + 0.5) });
        // tiny figure at the edge for scale
        person(ctx, 640, gy - 40, 2.2, { shirt: RED, skin: SKIN, t, i: 3 });
        // the drop beside the edge
        arrow(ctx, 830, gy - 230, 830, gy + 170, { color: TEAL, lw: 9, p: 1 });
        label(ctx, 'SOBRE UN DISCO', 540, 240, { size: 56, fill: WHITE, glowC: 'rgba(61,190,122,0.5)', p: pop(u, swU + 0.25) });
        label(ctx, 'LA LÍNEA DEL BORDE', 540, 330, { size: 56, fill: GREEN, p: pop(u, swU + 0.4) });
        label(ctx, 'EL ESPACIO, DE LADO', 540, 420, { size: 40, fill: TEAL, font: 'Nunito', p: pop(u, swU + 0.55) });
        ctx.restore();
        mia(ctx, 150, 1460, 0.9, { pose: 'point', face: 'worried', t, phase: 1.2, dir: 1 });
        globi(ctx, 940, 1300, 0.8, { mood: 'dizzy', t, phase: 2.6 });
      }
      break;
    }
    case 'G9': {
      const esU = EV.escape_G9 - S.G9.start;
      if (u < esU) {
        // Globi orbits a toon earth: closed dotted ellipse
        const ex = 540, ey = 900, er = 240;
        earthToon(ctx, ex, ey, er, { rot: t * 0.06 });
        const orR = 380, orRy = 130;
        ctx.setLineDash([14, 18]);
        ctx.strokeStyle = 'rgba(30,36,64,0.45)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(ex, ey, orR, orRy, -0.22, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        const oa = t * 2.2;
        const ox = ex + Math.cos(oa) * orR, oy = ey + Math.sin(oa) * orRy - 60;
        globi(ctx, ox, oy, 0.62, { mood: 'happy', t, phase: 1.0 });
        label(ctx, 'DAR UNA VUELTA', 540, 240, { size: 56, fill: WHITE, glowC: 'rgba(93,184,255,0.55)', p: pop(u, 0.15) });
        label(ctx, '¿NINGÚN SATÉLITE?', 540, 330, { size: 52, fill: BLUE, p: pop(u, 0.4) });
      } else {
        // disc: satellite spirals away (escape)
        const p = seg(u, esU, esU + 1.6);
        const cx = 540, cy = 980;
        discToon(ctx, cx, cy, 330, 110, { pulse: u, thick: 22, rings: 2 });
        // red spiral path
        ctx.strokeStyle = RED; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 60 * clamp(p, 0, 1); i++) {
          const f = i / 60, a = f * 9, r = 40 + f * 480;
          const xx = cx + Math.cos(a - 1.2) * r, yy = cy - 30 - Math.sin(a - 1.2) * r * 0.5;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        if (p > 0.05) {
          const f = clamp(p, 0, 1), a = f * 9, r = 40 + f * 480;
          ctx.save(); ctx.translate(cx + Math.cos(a - 1.2) * r, cy - 30 - Math.sin(a - 1.2) * r * 0.5); ctx.rotate(a);
          // generic cartoon satellite
          circle(ctx, 0, 0, 34, '#DDE6F5', INK, 6);
          fillRR(ctx, -60, -12, 34, 24, 8, BLUE, INK, 5);
          fillRR(ctx, 26, -12, 34, 24, 8, BLUE, INK, 5);
          circle(ctx, 0, -6, 10, RED, INK, 4);
          ctx.restore();
        }
        label(ctx, 'SE ESCAPA', 780, 380, { size: 64, fill: RED, glowC: 'rgba(213,43,30,0.5)', p: pop(u, esU + 0.3) });
        label(ctx, '✗', 930, 470, { size: 80, fill: RED, p: pop(u, esU + 0.5) });
        label(ctx, 'LAS ÓRBITAS PIDEN UN CENTRO', 540, 240, { size: 46, fill: WHITE, glowC: 'rgba(213,43,30,0.4)', p: pop(u, esU + 0.8) });
      }
      mia(ctx, 130, 1460, 0.9, { pose: 'point', face: u < esU ? 'gasp' : 'worried', t, phase: 0.7, dir: 1 });
      break;
    }
    case 'G10': {
      // closing: Mia + Globi + message; clean loop back to G1 composition
      const loopU = 8.2;   // S.G10.dur - 3.0 tail
      if (u < loopU) {
        earthToon(ctx, 540, 700, 170, { rot: t * 0.05, face: true });
        label(ctx, 'EL SECRETO NO ES LA FORMA', 540, 1010, { size: 60, fill: WHITE, glowC: 'rgba(124,92,224,0.5)', p: pop(u, 0.4) });
        label(ctx, 'ABAJO ES IGUAL PARA TODOS', 540, 1110, { size: 54, fill: VIOLET, p: pop(u, 1.1) });
        mia(ctx, 250, 1400, 1.15, { pose: u > 1.2 ? 'cheer' : 'point', face: 'grin', t, phase: 0.2, dir: 1 });
        globi(ctx, 820, 1400, 1.3, { mood: 'happy', t, phase: 1.8 });
      } else {
        // LOOP: same composition as G1, stamp about to slam
        const lu = u - loopU;
        earthToon(ctx, 540, 830, 300, { rot: t * 0.05 });
        cloud(ctx, 150, 620, 0.8, t, 10); cloud(ctx, 860, 1120, 0.9, t, 14);
        const tremble = Math.sin(t * 30) * 3 * clamp(lu, 0, 1);
        ctx.save(); ctx.translate(540 + tremble, lerp(120, 700, clamp(lu / 1.6, 0, 1))); ctx.rotate(-0.14);
        fillRR(ctx, -190, -90, 380, 180, 28, RED, INK, 10);
        fillRR(ctx, -172, -72, 344, 144, 20, null, WHITE, 7);
        text(ctx, '¿PLANA?', 0, 0, { size: 96, fill: WHITE, stroke: null, base: 'middle' });
        ctx.restore();
        mia(ctx, 165, 1490, 1.45, { pose: 'gasp', face: 'gasp', t, phase: 0, dir: 1 });
        globi(ctx, 900, 1360, 1.3, { mood: 'scared', t, phase: 2.2 });
        label(ctx, '¿Y SI LA TIERRA', 540, 220, { size: 88, fill: WHITE, glowC: 'rgba(93,184,255,0.7)', p: eout(seg(lu, 0.2, 0.7)) });
        label(ctx, 'FUERA PLANA?', 540, 330, { size: 96, fill: RED, glowC: 'rgba(213,43,30,0.5)', p: eout(seg(lu, 0.35, 0.85)) });
      }
      break;
    }
  }
}
function bubble(ctx, x, y, s, p, mark) {
  if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  ellipse(ctx, 0, 0, 74 * s, 56 * s, 0, WHITE, INK, 6);
  ctx.beginPath(); ctx.moveTo(-18 * s, 52 * s); ctx.lineTo(-30 * s, 84 * s); ctx.lineTo(4 * s, 56 * s);
  ctx.closePath(); ctx.fillStyle = WHITE; ctx.fill(); ctx.stroke();
  text(ctx, mark, 0, -2 * s, { size: 40 * s, fill: BLUE, stroke: null, base: 'middle' });
  ctx.restore();
}

// ---------- frame ----------
function frame(ctx, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  // current shot
  let shot = SHOTS[0];
  for (const s of SHOTS) if (t >= s.start && t < s.end) shot = s;
  const u = t - shot.start;
  const kinds = { G1: 'day', G2: 'cream', G3: 'day', G4: 'cream', G5: 'cream', G6: 'day', G7: 'cream', G8: 'day', G9: 'day', G10: 'day' };
  const cam = { cx: 0, cy: 0, zoom: 1 };
  bg(ctx, t, cam, kinds[shot.id] || 'day');
  // camera: whip offset + shake
  const whip = whipPan(ctx, u);
  const [sx, sy] = shakeOf(t);
  ctx.save();
  ctx.translate(-whip + sx, sy);
  drawShot(ctx, shot.id, u, t);
  ctx.restore();
  if (shot.id === 'G9') sweepGlobes(ctx, u);
  drawParticles(ctx, t);
  drawFlash(ctx, t);
  drawSubs(ctx, t);
}

// ---------- main ----------
const args = process.argv.slice(2);
const has = f => args.includes(f);
const atIdx = args.indexOf('--at');
async function main() {
  if (has('--video')) {
    const nFrames = Math.ceil(TOTAL * FPS);
    const proc = spawn(FF, ['-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS),
      '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
      path.join(ROOT, 'out/video_silent.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    for (let f = 0; f < nFrames; f++) {
      const t = f / FPS;
      frame(ctx, t);
      const { data } = ctx.getImageData(0, 0, W, H);
      if (!proc.stdin.write(Buffer.from(data))) await new Promise(r => proc.stdin.once('drain', r));
      if (f % 300 === 0) console.log(`frame ${f}/${nFrames}`);
    }
    proc.stdin.end();
    await new Promise(r => proc.on('close', r));
    console.log('video done');
  } else if (atIdx >= 0) {
    const times = args[atIdx + 1].split(',').map(Number);
    const outdir = args[args.indexOf('--outdir') + 1] || path.join(ROOT, 'out/check');
    fs.mkdirSync(outdir, { recursive: true });
    const tag = args[args.indexOf('--tag') + 1] || 'di';
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    for (const tt of times) {
      frame(ctx, tt);
      const f = path.join(outdir, `${tag}_${String(tt).replace('.', '_')}.png`);
      fs.writeFileSync(f, canvas.toBuffer('image/png'));
      console.log(f);
    }
    console.log('render_di_gravedad ready');
  }
}
main().catch(e => { console.error(e); process.exit(1); });
