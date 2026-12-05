#!/usr/bin/env node
/*
 * render_di_mentes.mjs — «Datos imposibles»: Las 10 mentes más brillantes (bright cartoon).
 * 1080x1920@30, cut-out Mia + Globi + genios cartoon genéricos, subs palabra por palabra.
 * Modes: --video | --at t,t,... [--outdir] [--tag]
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { execFileSync, spawn } from 'child_process';

const ROOT = '/home/user/reelmimic/projects/datos-imposibles-mentes';
const TOOL = '/home/user/reelmimic/tools';
const FF = execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();

const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json'), 'utf8'));
const SHOTS = tl.shots, EV = tl.events;
const W = tl.width, H = tl.height, FPS = tl.fps, TOTAL = tl.total;
const S = {}; for (const s of SHOTS) S[s.id] = s;

for (const f of ['Baloo2-ExtraBold.ttf', 'Nunito-ExtraBold.ttf', 'Nunito-Black.ttf'])
  GlobalFonts.registerFromPath(path.join(TOOL, 'fonts', f), f.split('-')[0]);

// ---- palette ----
const RED = '#D52B1E', BLUE = '#0039A6', SKY = '#5DB8FF', GREEN = '#3DBE7A',
  YELLOW = '#FFD23F', ORANGE = '#F4A340', WHITE = '#FFFFFF',
  VIOLET = '#7C5CE0', CREAM = '#FFF6E5', INK = '#1E2440', SKIN = '#E8A96C',
  HAIR = '#23232B', BROWN = '#8C5A34', TEAL = '#2FA8C4', PINK = '#F26B5E',
  GOLD = '#F5C242', GREY = '#B9C2D8', LEAD = '#8E97AD';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eo = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eout = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const eback = t => { const c = 1.7; t = clamp(t, 0, 1); const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const pop = (u, t0, dur = 0.30) => eback(seg(u, t0, t0 + dur));

// ---------- primitives ----------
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
function card(ctx, x, y, w, h, txt, { fill = WHITE, border = INK, txtFill = INK, size = 50, p = 1, font = 'Baloo2', lw = 7 } = {}) {
  if (p <= 0.01) return;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
  ctx.translate(-(x + w / 2), -(y + h / 2));
  fillRR(ctx, x, y, w, h, h / 2, fill, border, lw);
  text(ctx, txt, x + w / 2, y + h / 2, { size, fill: txtFill, stroke: null, base: 'middle', font });
  ctx.restore();
}
function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.42 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function odometer(ctx, u, t0, t1, to, x, y, { size = 130, fill = ORANGE, prefix = '', suffix = '', glowC = null } = {}) {
  if (u < t0) return;
  const k = Math.floor(eo(seg(u, t0, t1)) * to);
  ctx.save(); ctx.translate(x, y);
  const k2 = Math.max(0.9, 1 - 0.06 * (eo(seg(u, t0, t1)) % 0.5));
  ctx.scale(k2, k2);
  text(ctx, `${prefix}${k}${suffix}`, 0, 0, { size, fill, stroke: INK, sw: 12, base: 'middle', glowColor: glowC });
  ctx.restore();
}

// ---------- background ----------
function cloud(ctx, x, y, s, t, drift = 12) {
  const x2 = ((x + t * drift) % (W + 400)) - 200;
  ellipse(ctx, x2, y, 90 * s, 52 * s, 0, WHITE, null, 0);
  circle(ctx, x2 - 50 * s, y + 8 * s, 38 * s, WHITE);
  circle(ctx, x2 + 46 * s, y + 6 * s, 44 * s, WHITE);
  circle(ctx, x2 - 4 * s, y - 22 * s, 40 * s, WHITE);
  ellipse(ctx, x2, y + 26 * s, 70 * s, 18 * s, 0, '#DFECF7', null, 0);
}
function bg(ctx, t, cam, kind) {
  let g;
  if (kind === 'day') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#CFE9FF'); g.addColorStop(0.6, '#EAF6FF'); g.addColorStop(1, '#F7FBFF');
  } else {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FFF1D6'); g.addColorStop(0.6, CREAM); g.addColorStop(1, '#FFFBEF');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  glow(ctx, 940 - cam.cx * 0.1, 190, 300, YELLOW, 0.28);
  circle(ctx, 940 - cam.cx * 0.1, 190, 74, YELLOW, ORANGE, 7);
  if (kind === 'cream') {
    ctx.strokeStyle = 'rgba(212,196,160,0.35)'; ctx.lineWidth = 3;
    const off = (cam.cx * 0.35) % 120;
    for (let i = -1; i < 10; i++) { const x = i * 120 - off; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let j = 0; j < 17; j++) { ctx.beginPath(); ctx.moveTo(0, j * 120); ctx.lineTo(W, j * 120); ctx.stroke(); }
  } else {
    cloud(ctx, 120 - cam.cx * 0.3, 300 + Math.sin(t * 0.4) * 8, 1.0, t, 10);
    cloud(ctx, 640 - cam.cx * 0.45, 620 + Math.cos(t * 0.33) * 10, 0.8, t, 14);
    cloud(ctx, 880 - cam.cx * 0.6, 1050, 1.1, t, 8);
    cloud(ctx, 40 - cam.cx * 0.5, 1450, 0.9, t, 12);
  }
  for (let i = 0; i < 10; i++) {
    const bx = (rnd(i * 7.3) * W - cam.cx * 0.8 + W) % W;
    const by = rnd(i * 3.1) * H * 0.85 + 60 + Math.sin(t * (0.7 + rnd(i) * 0.6) + i) * 16;
    const r = 5 + rnd(i + 2) * 7;
    const a = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.1);
    ctx.globalAlpha = 0.35 + 0.4 * a;
    star(ctx, bx, by, r, [YELLOW, SKY, ORANGE, GREEN][i % 4]);
    ctx.globalAlpha = 1;
  }
}

// ---------- MIA ----------
function mia(ctx, x, y, s, { pose = 'idle', face = 'smile', t = 0, phase = 0, dir = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const breath = 1 + 0.02 * Math.sin(t * 2.6 + phase);
  const bounce = pose === 'walk' ? Math.abs(Math.sin(t * 9 + phase)) * 6 : 0;
  const bt = (t * 0.31 + phase * 0.13) % 1;
  const blink = (bt > 0.86 && bt < 0.93) ? 1 : 0;
  const lean = pose === 'walk' ? 0.16 : 0;
  ctx.rotate(lean + (pose === 'idle' ? Math.sin(t * 1.4 + phase) * 0.02 : 0));
  const legL = pose === 'walk' ? Math.sin(t * 9 + phase) * 0.55 : (pose === 'sleep' ? 1.4 : 0.12);
  const legR = pose === 'walk' ? Math.sin(t * 9 + phase + Math.PI) * 0.55 : (pose === 'sleep' ? 1.2 : -0.12);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#31405E'; ctx.lineWidth = 13 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 86 * s); ctx.lineTo(-7 * s + Math.sin(legL) * 26 * s, 132 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9 * s, 86 * s); ctx.lineTo(9 * s + Math.sin(legR) * 26 * s, 132 * s); ctx.stroke();
  ellipse(ctx, -7 * s + Math.sin(legL) * 26 * s + 5 * s, 138 * s, 16 * s, 10 * s, 0, BROWN, INK, 5);
  ellipse(ctx, 9 * s + Math.sin(legR) * 26 * s + 5 * s, 138 * s, 16 * s, 10 * s, 0, BROWN, INK, 5);
  ctx.save(); ctx.scale(1, breath); ctx.translate(0, -bounce);
  fillRR(ctx, -34 * s, -10 * s, 26 * s, 56 * s, 12 * s, YELLOW, INK, 5);
  ctx.restore();
  ctx.save(); ctx.scale(1, breath); ctx.translate(0, -bounce);
  fillRR(ctx, -26 * s, -6 * s, 52 * s, 96 * s, 22 * s, GREEN, INK, 7);
  ctx.strokeStyle = '#2F9E63'; ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(0, 86 * s); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5 * s;
  ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(0, 86 * s); ctx.stroke();
  const armSet = {
    idle: [[-0.5, 60], [0.5, 60]],
    point: [[-0.55, 62], [-1.35, 30]],
    gasp: [[-2.4, 30], [2.4, 30]],
    cheer: [[-2.5, 26], [2.5, 26]],
    walk: [[-0.4 + Math.sin(t * 9 + phase) * 0.5, 56], [0.4 - Math.sin(t * 9 + phase) * 0.5, 56]],
    think: [[-1.9, 40], [0.55, 58]],
    measure: [[-0.9, 46], [1.05, 40]],
  }[pose] || [[-0.5, 60], [0.5, 60]];
  armSet.forEach(([a, len], i) => {
    const ax = i === 0 ? -18 * s : 18 * s;
    ctx.save(); ctx.translate(ax, 8 * s); ctx.rotate(a);
    ctx.strokeStyle = GREEN; ctx.lineWidth = 14 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len * s); ctx.stroke();
    circle(ctx, 0, len * s + 6 * s, 9.5 * s, SKIN, INK, 4);
    ctx.restore();
  });
  ctx.restore();
  const hy = -34 * s * breath - bounce;
  ctx.save(); ctx.translate(0, hy); ctx.scale(breath, breath);
  ctx.save(); ctx.translate(-16 * s, -30 * s); ctx.rotate(0.5 + Math.sin(t * 2.2 - 0.5 + phase) * 0.28);
  ctx.strokeStyle = HAIR; ctx.lineWidth = 17 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6 * s, 30 * s, 10 * s, 58 * s); ctx.stroke();
  ctx.restore();
  circle(ctx, 0, 0, 34 * s, SKIN, INK, 7);
  ctx.beginPath(); ctx.arc(0, -6 * s, 33 * s, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fillStyle = HAIR; ctx.fill();
  ellipse(ctx, 20 * s, -16 * s, 12 * s, 9 * s, 0.5, HAIR, null, 0);
  ctx.beginPath(); ctx.arc(0, -10 * s, 30 * s, Math.PI, Math.PI * 2);
  ctx.fillStyle = RED; ctx.fill();
  ctx.lineWidth = 6 * s; ctx.strokeStyle = INK; ctx.stroke();
  fillRR(ctx, 8 * s, -14 * s, 30 * s, 10 * s, 5 * s, RED, INK, 5);
  star(ctx, -2 * s, -24 * s, 9 * s, WHITE);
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
  ctx.strokeStyle = HAIR; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
  const bup = face === 'gasp' ? -7 * s : face === 'worried' ? -2 * s : -4 * s;
  const btw = face === 'worried' ? 3 * s : 0;
  ctx.beginPath(); ctx.moveTo(2 * s, ey - 12 * s + bup + btw); ctx.lineTo(13 * s, ey - 13 * s + bup - btw); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(19 * s, ey - 13 * s + bup - btw); ctx.lineTo(30 * s, ey - 12 * s + bup + btw); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5 * s;
  if (face === 'gasp') ellipse(ctx, 17 * s, 16 * s, 7 * s, 9 * s, 0, '#7C2E23', INK, 3.5);
  else if (face === 'grin') { ctx.beginPath(); ctx.arc(17 * s, 12 * s, 10 * s, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
  else if (face === 'worried') { ctx.beginPath(); ctx.arc(17 * s, 20 * s, 7 * s, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(17 * s, 10 * s, 9 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}

// ---------- GLOBI ----------
function globi(ctx, x, y, s, { mood = 'happy', t = 0, phase = 0 } = {}) {
  const bob = Math.sin(t * 1.6 + phase) * 12;
  const shiver = mood === 'dizzy' ? Math.sin(t * 22) * 4 : 0;
  const sq = 1 + 0.05 * Math.sin(t * 2.1 + phase + 0.8);
  ctx.save(); ctx.translate(x + shiver, y + bob);
  const bt = (t * 0.31 + phase * 0.13) % 1;
  const blink = (bt > 0.8 && bt < 0.87) ? 1 : 0;
  ctx.save(); ctx.scale(2 - sq, sq);
  circle(ctx, 0, 0, 52 * s, SKY, INK, 7);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 49 * s, 0, Math.PI * 2); ctx.clip();
  ellipse(ctx, -24 * s, -22 * s, 20 * s, 14 * s, 0.4, GREEN, null, 0);
  ellipse(ctx, 22 * s, 14 * s, 17 * s, 12 * s, -0.4, GREEN, null, 0);
  ellipse(ctx, -14 * s, 26 * s, 12 * s, 9 * s, 0, GREEN, null, 0);
  ellipse(ctx, -18 * s, -18 * s, 20 * s, 12 * s, -0.5, 'rgba(255,255,255,0.35)', null, 0);
  ctx.restore();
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
  if (mood === 'scared') ellipse(ctx, 6 * s, 20 * s, 9 * s, 11 * s, 0, '#7C2E23', INK, 3.5);
  else { ctx.beginPath(); ctx.arc(4 * s, 12 * s, 14 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 5 * s; ctx.strokeStyle = INK; ctx.stroke(); }
  if (mood === 'sweat' || mood === 'scared') {
    const dy = (t * 60) % 40;
    ctx.globalAlpha = 0.9;
    ellipse(ctx, 40 * s, -18 * s + dy, 6 * s, 9 * s, 0.3, '#AEE6FF', INK, 3);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.restore();
}

// ---------- generic genius cartoon (no real likeness) ----------
function genius(ctx, x, y, s, { coat = WHITE, hair = GREY, hat = null, glasses = false, pose = 'idle', t = 0, i = 0, dir = 1, beard = false } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const breath = 1 + 0.02 * Math.sin(t * 2.4 + i);
  const bt = (t * 0.31 + i * 0.13) % 1;
  const blink = (bt > 0.84 && bt < 0.91) ? 1 : 0;
  const legL = pose === 'walk' ? Math.sin(t * 8 + i) * 0.5 : 0.15;
  const legR = pose === 'walk' ? Math.sin(t * 8 + i + Math.PI) * 0.5 : -0.15;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#31405E'; ctx.lineWidth = 12 * s;
  ctx.beginPath(); ctx.moveTo(-6 * s, 80 * s); ctx.lineTo(-6 * s + Math.sin(legL) * 24 * s, 124 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8 * s, 80 * s); ctx.lineTo(8 * s + Math.sin(legR) * 24 * s, 124 * s); ctx.stroke();
  ellipse(ctx, -6 * s + Math.sin(legL) * 24 * s, 130 * s, 15 * s, 9 * s, 0, INK, null, 0);
  ellipse(ctx, 8 * s + Math.sin(legR) * 24 * s, 130 * s, 15 * s, 9 * s, 0, INK, null, 0);
  ctx.save(); ctx.scale(1, breath);
  fillRR(ctx, -28 * s, -8 * s, 56 * s, 92 * s, 24 * s, coat, INK, 7);
  ctx.strokeStyle = 'rgba(30,36,64,0.5)'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(0, 80 * s); ctx.stroke();
  const arms = pose === 'sit' ? [[-1.1, 44], [1.1, 44]] : [[-0.5, 54], [0.5, 54]];
  arms.forEach(([a, len], k) => {
    const ax = k === 0 ? -18 * s : 18 * s;
    ctx.save(); ctx.translate(ax, 6 * s); ctx.rotate(a);
    ctx.strokeStyle = coat; ctx.lineWidth = 13 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len * s); ctx.stroke();
    circle(ctx, 0, len * s + 6 * s, 9 * s, SKIN, INK, 4);
    ctx.restore();
  });
  ctx.restore();
  const hy = -36 * s * breath;
  ctx.save(); ctx.translate(0, hy);
  circle(ctx, 0, 0, 32 * s, SKIN, INK, 7);
  ctx.beginPath(); ctx.arc(0, -4 * s, 31 * s, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = hair; ctx.fill();
  ellipse(ctx, 22 * s, -14 * s, 11 * s, 8 * s, 0.5, hair, null, 0);
  if (hat === 'biretta') { fillRR(ctx, -34 * s, -40 * s, 68 * s, 18 * s, 8 * s, RED, INK, 5); fillRR(ctx, -40 * s, -30 * s, 80 * s, 8 * s, 4 * s, RED, INK, 4); }
  if (hat === 'cap') { ctx.beginPath(); ctx.arc(0, -8 * s, 30 * s, Math.PI, Math.PI * 2); ctx.fillStyle = GREY; ctx.fill(); ctx.stroke(); }
  if (glasses) {
    circle(ctx, -9 * s, 0, 10 * s, 'rgba(255,255,255,0.5)', INK, 3.5);
    circle(ctx, 13 * s, 0, 10 * s, 'rgba(255,255,255,0.5)', INK, 3.5);
    ctx.beginPath(); ctx.moveTo(1 * s, 0); ctx.lineTo(3 * s, 0); ctx.strokeStyle = INK; ctx.lineWidth = 3 * s; ctx.stroke();
    circle(ctx, -9 * s, 0, 3.5 * s, INK, null, 0);
    circle(ctx, 13 * s, 0, 3.5 * s, INK, null, 0);
  } else if (blink) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5 * s;
    ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(-4 * s, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8 * s, 0); ctx.lineTo(18 * s, 0); ctx.stroke();
  } else {
    circle(ctx, -9 * s, 0, 4.5 * s, INK, null, 0);
    circle(ctx, 13 * s, 0, 4.5 * s, INK, null, 0);
  }
  if (beard) ellipse(ctx, 4 * s, 20 * s, 12 * s, 9 * s, 0, hair, null, 0);
  ctx.beginPath(); ctx.arc(2 * s, 12 * s, 8 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 4 * s; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ---------- number + name plate ----------
function numName(ctx, u, num, name, { numFill = BLUE, t0 = 0.2, border = BLUE } = {}) {
  odometer(ctx, u, t0, t0 + 0.7, num, 250, 430, { size: 150, fill: numFill });
  let size = 58;
  while (measure(ctx, name, size, 'Baloo2') > 500 && size > 32) size -= 2;
  card(ctx, 390, 360, 560, 130, name, { fill: WHITE, border, txtFill: border, size, p: pop(u, t0 + 0.25) });
}
function label(ctx, txt, x, y, { size = 54, fill = WHITE, stroke = INK, glowC = null, font = 'Baloo2', p = 1 } = {}) {
  if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y);
  const k = 0.85 + 0.15 * p;
  ctx.scale(k, k); ctx.globalAlpha = clamp(p, 0, 1);
  text(ctx, txt, 0, 0, { size, fill, stroke, sw: 10, font, glowColor: glowC });
  ctx.restore();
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

// brain (hook + Einstein #1)
function brain(ctx, x, y, r, t, { face = true } = {}) {
  glow(ctx, x, y, r * 1.5, PINK, 0.30);
  ctx.save(); ctx.translate(x, y);
  const wob = Math.sin(t * 2.2) * 0.04;
  ctx.rotate(wob);
  circle(ctx, -r * 0.42, 0, r * 0.52, PINK, INK, 8);
  circle(ctx, r * 0.10, -r * 0.28, r * 0.55, PINK, INK, 8);
  circle(ctx, r * 0.42, r * 0.10, r * 0.48, PINK, INK, 8);
  ellipse(ctx, 0, r * 0.38, r * 0.7, r * 0.42, 0, PINK, INK, 8);
  // squiggles
  ctx.strokeStyle = 'rgba(124,46,35,0.55)'; ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const yy = -r * 0.4 + i * r * 0.28;
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) {
      const xx = -r * 0.7 + j * r * 0.12;
      const k = j === 0 ? 'moveTo' : 'lineTo';
      ctx[k](xx, yy + Math.sin(j * 1.7 + i * 2) * r * 0.09);
    }
    ctx.stroke();
  }
  if (face) {
    circle(ctx, -r * 0.28, r * 0.10, r * 0.14, WHITE, INK, 4);
    circle(ctx, r * 0.14, r * 0.10, r * 0.14, WHITE, INK, 4);
    circle(ctx, -r * 0.26, r * 0.12, r * 0.06, INK, null, 0);
    circle(ctx, r * 0.16, r * 0.12, r * 0.06, INK, null, 0);
    ctx.beginPath(); ctx.arc(-r * 0.06, r * 0.30, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
}
function stamp(ctx, u, hitU, x, y, txt, { w = 460, h = 150, size = 64, fill = RED } = {}) {
  // anticipation hover -> slam at hitU
  const sq = clamp(1 - (u - hitU) * 5, 0, 1);
  let sy = y, sc = 1, rot = -0.12;
  if (u < hitU) { const rise = eout(seg(u, hitU - 0.35, hitU)); sy = lerp(y - 80, y, rise); sc = 1 + 0.10 * rise; }
  else { sc = 1 - 0.10 * sq; rot = -0.12 + 0.08 * sq; }
  ctx.save(); ctx.translate(x, sy); ctx.rotate(rot); ctx.scale(sc, sc);
  fillRR(ctx, -w / 2, -h / 2, w, h, 24, fill, INK, 10);
  fillRR(ctx, -w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 16, null, WHITE, 6);
  text(ctx, txt, 0, 0, { size, fill: WHITE, stroke: null, base: 'middle' });
  ctx.restore();
}

// ---------- subtitles ----------
function drawSubs(ctx, t) {
  let cur = null;
  for (const s of SHOTS) for (const c of s.captions) if (t >= c.t0 && t < c.t1) cur = c;
  if (!cur) return;
  const SIZE = 124;
  const words = cur.words.map(w => ({ ...w, width: measure(ctx, w.w, SIZE, 'Baloo2') }));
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
    }
  });
  ctx.restore();
}

// ---------- impacts / whip / particles ----------
const IMPACTS = [
  { at: EV.stamp_H, x: 540, y: 780, n: 14 },
  { at: EV.eureka, x: 540, y: 880, n: 16 },
  { at: EV.juicio, x: 700, y: 830, n: 12 },
  { at: EV.cerebro, x: 540, y: 900, n: 14 },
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
  // confetti at the final loop celebration (S1A burst)
  const dc = t - (S.S1A.start + 0.4);
  if (dc > 0 && dc < 1.2) {
    const p = dc / 1.2;
    for (let i = 0; i < 36; i++) {
      const x = rnd(i * 5.1) * W + Math.sin(t * 2 + i) * 24;
      const y = (rnd(i * 2.7) * 300 + 150) + p * (800 + rnd(i) * 600);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 4 + i);
      ctx.globalAlpha = clamp(2 - p * 2.4, 0, 1);
      ctx.fillStyle = [RED, YELLOW, SKY, GREEN, ORANGE, VIOLET][i % 6];
      ctx.fillRect(-9, -5, 18, 10); ctx.restore(); ctx.globalAlpha = 1;
    }
  }
  // rising radiation sparks (Curie)
  const d10 = t - S.S10.start;
  if (d10 > 2.6 && d10 < 6.5) {
    for (let i = 0; i < 12; i++) {
      const ph = (d10 * 0.5 + rnd(i * 3)) % 1;
      const x = 420 + rnd(i + 7) * 280, y = 1180 - ph * 500;
      ctx.globalAlpha = (1 - ph) * 0.8;
      star(ctx, x, y, 7 + rnd(i) * 6, GREEN);
      ctx.globalAlpha = 1;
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
function whipPan(ctx, u) {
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
function sweepGears(ctx, u) { // thematic 0.3 s sweep for the computer transition (S6)
  if (u > 0.32) return;
  const p = seg(u, 0, 0.32);
  for (let i = 0; i < 5; i++) {
    const x = -140 + p * (W + 300) + i * 200;
    const y = 420 + i * 240;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p * 9 + i);
    circle(ctx, 0, 0, 40, GREY, INK, 6);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      fillRR(ctx, Math.cos(a) * 40 - 7, Math.sin(a) * 40 - 7, 14, 14, 4, GREY, INK, 3);
    }
    circle(ctx, 0, 0, 14, CREAM, INK, 5);
    ctx.restore();
  }
}

// ---------- scenes ----------
function drawShot(ctx, id, u, t) {
  switch (id) {
    case 'H': {
      label(ctx, 'LAS 10 MENTES MÁS BRILLANTES', 540, 220, { size: 58, fill: BLUE, glowC: 'rgba(93,184,255,0.6)', p: 1 });
      brain(ctx, 540, 800, 210, t);
      // orbiting question marks
      for (let i = 0; i < 3; i++) {
        const a = t * 1.4 + i * 2.1;
        const qx = 540 + Math.cos(a) * 320, qy = 800 + Math.sin(a) * 120;
        ctx.save(); ctx.translate(qx, qy); ctx.rotate(Math.sin(a) * 0.2);
        text(ctx, '?', 0, 0, { size: 76, fill: [BLUE, ORANGE, GREEN][i], base: 'middle', glowColor: 'rgba(93,184,255,0.5)' });
        ctx.restore();
      }
      stamp(ctx, u, EV.stamp_H - S.H.start, 540, 1140, '¿QUIÉN ES EL Nº1?', { w: 560, h: 150 });
      mia(ctx, 165, 1490, 1.45, { pose: u > EV.stamp_H - S.H.start ? 'point' : 'gasp', face: u > EV.stamp_H - S.H.start ? 'grin' : 'gasp', t, phase: 0, dir: 1 });
      globi(ctx, 900, 1360, 1.3, { mood: u > 2.3 ? 'sweat' : 'dizzy', t, phase: 2.2 });
      break;
    }
    case 'S10': {
      numName(ctx, u, 10, 'MARIE CURIE', { numFill: GREEN, border: GREEN });
      // two Nobel medals
      [[400, 880], [680, 880]].forEach(([mx, my], i) => {
        const p = pop(u, 0.9 + i * 0.3);
        if (p <= 0.01) return;
        ctx.save(); ctx.translate(mx, my); ctx.scale(p, p);
        ctx.beginPath(); ctx.moveTo(-30, -60); ctx.lineTo(0, -30); ctx.lineTo(30, -60); ctx.lineTo(0, -8); ctx.closePath();
        ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
        circle(ctx, 0, 20, 46, GOLD, INK, 7);
        circle(ctx, 0, 20, 30, '#FFE28A', null, 0);
        text(ctx, 'N', 0, 24, { size: 40, fill: INK, stroke: null, base: 'middle' });
        ctx.restore();
      });
      // notebook with radiation sparks + lead box
      const np = pop(u, 1.7);
      if (np > 0.01) {
        ctx.save(); ctx.translate(400, 1240); ctx.scale(np, np);
        fillRR(ctx, -110, -80, 220, 160, 14, WHITE, INK, 7);
        ctx.strokeStyle = GREEN; ctx.lineWidth = 6;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-80, -50 + i * 26); ctx.lineTo(80, -50 + i * 26); ctx.stroke(); }
        ctx.beginPath();
        for (let i = 0; i < 5; i++) { circle(ctx, -95 + 0, -60 + i * 26, 5, GREY, INK, 2); }
        ctx.restore();
      }
      const lp = pop(u, 2.1);
      if (lp > 0.01) {
        ctx.save(); ctx.translate(740, 1250); ctx.scale(lp, lp);
        fillRR(ctx, -120, -70, 240, 140, 12, LEAD, INK, 7);
        fillRR(ctx, -120, -70, 240, 26, 12, '#A9B2C6', null, 0);
        ctx.restore();
      }
      label(ctx, 'SIGUEN RADIACTIVOS', 540, 1430, { size: 46, fill: GREEN, font: 'Nunito', p: pop(u, 2.5) });
      mia(ctx, 150, 1460, 0.95, { pose: 'measure', face: 'smile', t, phase: 0.9, dir: 1 });
      globi(ctx, 950, 1060, 0.8, { mood: 'sweat', t, phase: 2.8 });
      break;
    }
    case 'S9': {
      numName(ctx, u, 9, 'NIKOLA TESLA', { numFill: YELLOW, border: ORANGE });
      // tesla coil
      ctx.save(); ctx.translate(380, 980);
      fillRR(ctx, -70, -220, 140, 340, 20, GREY, INK, 7);
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-70, -180 + i * 44); ctx.lineTo(70, -180 + i * 44); ctx.stroke(); }
      circle(ctx, 0, -260, 60, '#D8DEEE', INK, 7);
      ctx.restore();
      // animated bolts to the bulb
      const bx = 780, by = 880;
      for (let k = 0; k < 3; k++) {
        const ph = (t * 5 + k * 1.3) % 1;
        if (ph > 0.55) continue;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = k % 2 ? YELLOW : WHITE; ctx.lineWidth = 8; ctx.lineJoin = 'round';
        ctx.beginPath();
        let px = 380, py = 720;
        ctx.moveTo(px, py);
        for (let j = 1; j <= 5; j++) {
          px = 380 + (bx - 380) * j / 5 + (rnd(k * 7 + j + Math.floor(t * 10)) - 0.5) * 70;
          py = 720 + (by - 720) * j / 5 + (rnd(k * 3 + j * 2) - 0.5) * 50;
          ctx.lineTo(px, py);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      // house + bulb (inside the house)
      fillRR(ctx, 700, 940, 200, 160, 14, WHITE, INK, 7);
      ctx.beginPath(); ctx.moveTo(680, 940); ctx.lineTo(800, 840); ctx.lineTo(920, 940); ctx.closePath();
      ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      circle(ctx, 800, 1000, 34, YELLOW, INK, 6);
      glow(ctx, 800, 1000, 90 + Math.sin(t * 6) * 12, YELLOW, 0.5);
      label(ctx, 'CORRIENTE ALTERNA', 540, 1430, { size: 46, fill: ORANGE, font: 'Nunito', p: pop(u, 2.2) });
      mia(ctx, 150, 1460, 0.95, { pose: 'point', face: 'smile', t, phase: 0.4, dir: 1 });
      globi(ctx, 950, 480, 0.8, { mood: 'happy', t, phase: 1.6 });
      break;
    }
    case 'S8': {
      numName(ctx, u, 8, 'LEONARDO DA VINCI', { numFill: BLUE, border: BLUE });
      odometer(ctx, u, 1.0, 2.2, 400, 760, 630, { size: 100, fill: BLUE, prefix: '−', suffix: ' AÑOS' });
      // ornithopter with flapping wings
      ctx.save(); ctx.translate(540, 880);
      const flap = Math.sin(t * 7) * 0.45;
      [-1, 1].forEach(side => {
        ctx.save(); ctx.scale(side, 1); ctx.rotate(-flap);
        ctx.beginPath(); ctx.moveTo(0, -20);
        ctx.quadraticCurveTo(150, -170, 320, -60);
        ctx.quadraticCurveTo(170, -10, 0, 30);
        ctx.closePath();
        ctx.fillStyle = '#C8A06B'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      });
      ellipse(ctx, 0, 40, 60, 90, 0, '#A9713F', INK, 7);
      circle(ctx, 0, -30, 34, '#C8A06B', INK, 6);
      ctx.restore();
      // mirror writing parchment
      const pp = pop(u, 2.2);
      if (pp > 0.01) {
        ctx.save(); ctx.translate(540, 1300); ctx.scale(pp, pp);
        fillRR(ctx, -260, -90, 520, 180, 14, '#F1DDB2', INK, 7);
        ctx.save(); ctx.scale(-1, 1);
        text(ctx, 'DA VINCI', 0, -20, { size: 56, fill: '#6B4E2E', stroke: null, base: 'middle', font: 'Nunito', weight: '900' });
        ctx.restore();
        ctx.strokeStyle = '#B99B62'; ctx.lineWidth = 5;
        for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(-200, 20 + i * 34); ctx.lineTo(200, 20 + i * 34); ctx.stroke(); }
        ctx.restore();
      }
      label(ctx, 'ESCRIBÍA EN ESPEJO', 540, 1450, { size: 44, fill: TEAL, font: 'Nunito', p: pop(u, 2.6) });
      mia(ctx, 150, 1460, 0.95, { pose: 'point', face: 'grin', t, phase: 1.2, dir: 1 });
      globi(ctx, 950, 1180, 0.8, { mood: 'happy', t, phase: 0.6 });
      break;
    }
    case 'DEB': {
      label(ctx, '¿TU NÚMERO UNO?', 540, 300, { size: 64, fill: WHITE, glowC: 'rgba(124,92,224,0.6)', p: pop(u, 0.15) });
      brain(ctx, 540, 820, 170, t);
      const names = [['¿EINSTEIN?', RED, 230], ['¿CURIE?', BLUE, 540], ['¿TÚ?', GREEN, 850]];
      names.forEach(([txt, col, x], i) => {
        const p = pop(u, 0.6 + i * 0.22);
        const blink = 1 + 0.07 * Math.sin(u * 6.2 + i * 2.1);
        ctx.save(); ctx.translate(x, 1180); ctx.scale(blink, blink);
        card(ctx, -150, -60, 300, 120, txt, { fill: col, txtFill: WHITE, size: 44, p });
        ctx.restore();
      });
      bubble(ctx, 150 + Math.sin(u * 2) * 12, 1020, 0.9, pop(u, 1.5), '¿…?');
      bubble(ctx, 930 + Math.cos(u * 2) * 12, 1000, 0.85, pop(u, 1.9), '¡…!');
      mia(ctx, 950, 1440, 0.95, { pose: 'think', face: 'worried', t, phase: 0.5, dir: -1 });
      globi(ctx, 110, 1420, 0.85, { mood: 'scared', t, phase: 3.0 });
      break;
    }
    case 'S7': {
      numName(ctx, u, 7, 'ARQUÍMEDES', { numFill: SKY, border: TEAL });
      // bathtub with rising water
      ctx.save(); ctx.translate(540, 1060);
      fillRR(ctx, -300, -110, 600, 240, 50, WHITE, INK, 8);
      const wl = lerp(40, 170, eout(seg(u, 0.8, 2.4)));
      ctx.save(); ctx.beginPath(); fillRR(ctx, -278, 108 - wl, 556, wl, 40, '#AEE0F5', null, 0); ctx.restore();
      ellipse(ctx, 0, 110 - wl, 270, 22, 0, '#C9ECFA', null, 0);
      // crown floating
      const cy2 = 96 - wl + Math.sin(t * 2.5) * 6;
      ctx.save(); ctx.translate(60, cy2);
      ctx.beginPath(); ctx.moveTo(-50, 24); ctx.lineTo(-50, -16); ctx.lineTo(-28, 4); ctx.lineTo(-10, -26); ctx.lineTo(10, 4); ctx.lineTo(28, -26); ctx.lineTo(46, -16); ctx.lineTo(46, 24); ctx.closePath();
      ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
      // faucet
      ctx.strokeStyle = GREY; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(-260, -110); ctx.lineTo(-260, -190); ctx.lineTo(-210, -190); ctx.stroke();
      ctx.restore();
      // splashes
      const sp = seg(u, 0.8, 1.3);
      if (sp > 0 && sp < 1) {
        for (let i = 0; i < 8; i++) {
          const a = rnd(i * 3) * Math.PI - Math.PI;
          circle(ctx, 540 + Math.cos(a) * 130 * sp, 950 - Math.abs(Math.sin(a)) * 160 * sp + 120 * sp * sp, 8, '#AEE0F5', INK, 3);
        }
      }
      stamp(ctx, u, EV.eureka - S.S7.start, 540, 700, '¡EUREKA!', { w: 470, h: 150, fill: ORANGE });
      mia(ctx, 150, 1460, 0.95, { pose: u > 3 ? 'cheer' : 'point', face: 'grin', t, phase: 0.2, dir: 1 });
      globi(ctx, 930, 1180, 0.85, { mood: u > 2.4 ? 'happy' : 'happy', t, phase: 2.0 });
      break;
    }
    case 'S6': {
      numName(ctx, u, 6, 'ADA LOVELACE', { numFill: VIOLET, border: VIOLET });
      odometer(ctx, u, 1.1, 2.3, 100, 780, 560, { size: 110, fill: VIOLET, prefix: '−', suffix: ' AÑOS' });
      // punch card drawing in
      const cp = eout(seg(u, 0.7, 2.2));
      ctx.save(); ctx.translate(430, 1020);
      fillRR(ctx, -240, -160, 480, 320 * cp, 16, WHITE, INK, 7);
      ctx.save(); ctx.beginPath(); ctx.rect(-240, -160, 480, 320 * cp); ctx.clip();
      for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) {
        const filled = rnd(r * 10 + c) > 0.5;
        circle(ctx, -200 + c * 44, -120 + r * 46, filled ? 12 : 8, filled ? VIOLET : '#D9D2F0', INK, 2.5);
      }
      ctx.restore();
      ctx.restore();
      // gear rotating
      ctx.save(); ctx.translate(800, 1120); ctx.rotate(t * 2.2);
      circle(ctx, 0, 0, 60, GREY, INK, 6);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        fillRR(ctx, Math.cos(a) * 60 - 9, Math.sin(a) * 60 - 9, 18, 18, 5, GREY, INK, 3);
      }
      circle(ctx, 0, 0, 20, CREAM, INK, 5);
      ctx.restore();
      label(ctx, 'EL PRIMER PROGRAMA', 540, 1430, { size: 46, fill: VIOLET, font: 'Nunito', p: pop(u, 2.5) });
      mia(ctx, 150, 1460, 0.95, { pose: 'point', face: 'smile', t, phase: 0.8, dir: 1 });
      globi(ctx, 950, 1280, 0.8, { mood: 'happy', t, phase: 1.4 });
      break;
    }
    case 'S5': {
      numName(ctx, u, 5, 'GALILEO GALILEI', { numFill: SKY, border: SKY });
      // jupiter with 4 moons
      circle(ctx, 790, 700, 110, '#E8B26B', INK, 7);
      ctx.save(); ctx.beginPath(); ctx.arc(790, 700, 108, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(124,74,26,0.5)'; ctx.lineWidth = 12;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(790, 660 + i * 44, 120, 14, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * 1.57;
        circle(ctx, 790 + Math.cos(a) * 165, 700 + Math.sin(a) * 60, 12, WHITE, INK, 4);
      }
      // telescope
      ctx.save(); ctx.translate(400, 950); ctx.rotate(-0.5);
      fillRR(ctx, -150, -30, 300, 60, 26, GOLD, INK, 7);
      circle(ctx, -150, 0, 30, '#FFE28A', INK, 6);
      ctx.restore();
      ctx.strokeStyle = BROWN; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(400, 990); ctx.lineTo(340, 1180); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(400, 990); ctx.lineTo(460, 1180); ctx.stroke();
      // gavel strikes at juicio
      const juU = EV.juicio - S.S5.start;
      const gAng = u < juU ? -0.9 + Math.sin(u * 3) * 0.06 : -0.35 + 0.25 * Math.max(0, 1 - (u - juU) * 5);
      ctx.save(); ctx.translate(560, 980); ctx.rotate(gAng);
      fillRR(ctx, -110, -16, 220, 32, 16, BROWN, INK, 6);
      fillRR(ctx, -150, -34, 60, 68, 12, BROWN, INK, 6);
      ctx.restore();
      if (u >= juU) stamp(ctx, u, juU, 540, 560, 'A JUICIO', { w: 420, h: 130, fill: RED });
      label(ctx, 'GIRA ALREDEDOR DEL SOL', 600, 1440, { size: 40, fill: BLUE, font: 'Nunito', p: pop(u, 2.4) });
      mia(ctx, 150, 1460, 0.95, { pose: 'point', face: 'gasp', t, phase: 0.3, dir: 1 });
      globi(ctx, 950, 1300, 0.8, { mood: u > juU ? 'scared' : 'happy', t, phase: 1.9 });
      break;
    }
    case 'S4': {
      numName(ctx, u, 4, 'ARISTÓTELES', { numFill: ORANGE, border: ORANGE });
      // unrolling scroll
      const sp = eout(seg(u, 0.6, 2.0));
      ctx.save(); ctx.translate(540, 1000);
      fillRR(ctx, -280, -170 * sp - 20, 560, 340 * sp, 18, '#F1DDB2', INK, 7);
      fillRR(ctx, -300, -190 * sp, 40, 380 * sp, 16, '#D9BE85', INK, 5);
      fillRR(ctx, 260, -190 * sp, 40, 380 * sp, 16, '#D9BE85', INK, 5);
      ctx.save(); ctx.beginPath(); ctx.rect(-280, -190 * sp, 560, 380 * sp); ctx.clip();
      ctx.strokeStyle = '#B99B62'; ctx.lineWidth = 6;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-220, -120 + i * 50); ctx.lineTo(220, -120 + i * 50); ctx.stroke(); }
      ctx.restore();
      ctx.restore();
      // helmet
      const hp = pop(u, 2.1);
      if (hp > 0.01) {
        ctx.save(); ctx.translate(820, 1080); ctx.scale(hp, hp);
        ctx.beginPath(); ctx.arc(0, 0, 70, Math.PI, Math.PI * 2);
        ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
        fillRR(ctx, -10, -130, 20, 70, 10, RED, INK, 5);
        ctx.restore();
      }
      card(ctx, 200, 1330, 680, 110, 'MAESTRO DE ALEJANDRO', { fill: WHITE, border: ORANGE, txtFill: ORANGE, size: 46, p: pop(u, 2.5) });
      mia(ctx, 150, 1460, 0.95, { pose: 'point', face: 'smile', t, phase: 0.6, dir: 1 });
      globi(ctx, 950, 700, 0.8, { mood: 'happy', t, phase: 1.1 });
      break;
    }
    case 'S3': {
      numName(ctx, u, 3, 'ISAAC NEWTON', { numFill: GREEN, border: GREEN });
      // tree
      circle(ctx, 280, 700, 190, '#4FCF85', INK, 8);
      ellipse(ctx, 200, 640, 110, 70, 0.3, '#3DBE7A', null, 0);
      fillRR(ctx, 250, 850, 60, 180, 20, BROWN, INK, 7);
      // sitting genius on a grass hill
      ellipse(ctx, 330, 1240, 160, 28, 0, '#4FCF85', INK, 6);
      genius(ctx, 330, 1090, 1.1, { coat: GREY, hair: '#C9C9C9', glasses: true, pose: 'sit', t, i: 3 });
      // apple falls with anticipation
      const bonkU = 3.3;
      let ay;
      if (u < bonkU - 0.3) ay = 560;
      else if (u < bonkU) { const lift = Math.sin(seg(u, bonkU - 0.3, bonkU) * Math.PI) * 14; ay = 560 + lift; }
      else ay = 560 + eo(seg(u, bonkU, bonkU + 0.22)) * 380;
      circle(ctx, 560, ay, 30, RED, INK, 6);
      ctx.strokeStyle = BROWN; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(560, ay - 26); ctx.quadraticCurveTo(576, ay - 44, 590, ay - 40); ctx.stroke();
      if (u > bonkU + 0.22) { circle(ctx, 430, 1215, 14, RED, INK, 4); }
      // prism + rainbow fan
      const pr = pop(u, 1.4);
      if (pr > 0.01) {
        ctx.save(); ctx.translate(780, 1060); ctx.scale(pr, pr);
        ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(56, 44); ctx.lineTo(-56, 44); ctx.closePath();
        ctx.fillStyle = '#D8DEEE'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
        const fan = eout(seg(u, 1.8, 2.6));
        const cols = [RED, YELLOW, GREEN, SKY, VIOLET];
        cols.forEach((c, i) => {
          const a2 = -0.5 + i * 0.22 * fan + 0.35 * fan;
          ctx.strokeStyle = c; ctx.lineWidth = 10; ctx.globalAlpha = 0.75;
          ctx.beginPath(); ctx.moveTo(780, 1060);
          ctx.lineTo(780 + Math.cos(a2) * 240, 1060 + Math.sin(a2 + 0.6) * 240);
          ctx.stroke(); ctx.globalAlpha = 1;
        });
      }
      card(ctx, 200, 1420, 680, 110, 'GRAVEDAD · CÁLCULO · LUZ', { fill: YELLOW, txtFill: INK, size: 46, p: pop(u, 4.6) });
      mia(ctx, 150, 1460, 0.95, { pose: 'idle', face: 'grin', t, phase: 1.0, dir: 1 });
      globi(ctx, 950, 480, 0.8, { mood: 'dizzy', t, phase: 0.4 });
      break;
    }
    case 'S2': {
      numName(ctx, u, 2, 'SRINIVASA RAMANUJAN', { numFill: RED, border: RED, t0: 0.25 });
      odometer(ctx, u, 4.4, 5.4, 32, 760, 630, { size: 100, fill: RED, suffix: ' AÑOS' });
      // sleeping genius
      ctx.save(); ctx.translate(360, 1140); ctx.rotate(1.35);
      genius(ctx, 0, 0, 1.1, { coat: WHITE, hair: HAIR, pose: 'sit', t, i: 5 });
      ctx.restore();
      // dream cloud with floating formulas
      ctx.save(); ctx.translate(640, 760);
      ellipse(ctx, 0, 0, 250, 145, 0, WHITE, INK, 7);
      ellipse(ctx, -160, 70, 70, 44, 0, WHITE, INK, 6);
      ellipse(ctx, -230, 120, 40, 26, 0, WHITE, INK, 5);
      const syms = ['∞', 'π', '√'];
      syms.forEach((sy2, i) => {
        const fx = -140 + i * 140 + Math.sin(t * 1.6 + i * 2) * 14;
        const fy = Math.cos(t * 1.3 + i) * 16;
        text(ctx, sy2, fx, fy, { size: 64, fill: [BLUE, RED, GREEN][i], base: 'middle', glowColor: 'rgba(124,92,224,0.4)' });
      });
      ctx.restore();
      // Zzz from the sleeper
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.9 + i * 0.33) % 1;
        text(ctx, 'z', 470 + ph * 40, 1000 - ph * 90, { size: 40 + ph * 22, fill: BLUE, base: 'middle', glowColor: 'rgba(93,184,255,0.4)' });
      }
      label(ctx, 'MILES DE RESULTADOS', 540, 1430, { size: 46, fill: RED, font: 'Nunito', p: pop(u, 5.0) });
      mia(ctx, 150, 1460, 0.95, { pose: 'think', face: 'gasp', t, phase: 0.7, dir: 1 });
      globi(ctx, 950, 1340, 0.8, { mood: 'happy', t, phase: 2.4 });
      break;
    }
    case 'S1A': {
      label(ctx, 'PERO ESPERA…', 540, 240, { size: 72, fill: YELLOW, glowC: 'rgba(255,210,63,0.7)', p: pop(u, 0.10) });
      numName(ctx, u, 1, 'ALBERT EINSTEIN', { numFill: BLUE, border: BLUE, t0: 0.4 });
      // two clocks: fast vs slow
      [[380, 0, 'RÁPIDO'], [700, 1, 'LENTO']].forEach(([cx2, slow, tag], i) => {
        ctx.save(); ctx.translate(cx2, 940);
        circle(ctx, 0, 0, 110, WHITE, INK, 8);
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); ctx.lineTo(Math.cos(a) * 102, Math.sin(a) * 102); ctx.stroke();
        }
        const ang = t * (i ? 0.6 : 5.5);
        ctx.strokeStyle = RED; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang - Math.PI / 2) * 80, Math.sin(ang - Math.PI / 2) * 80); ctx.stroke();
        const ang2 = t * (i ? 0.5 : 5.0) / 12;
        ctx.strokeStyle = INK; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang2 - Math.PI / 2) * 58, Math.sin(ang2 - Math.PI / 2) * 58); ctx.stroke();
        circle(ctx, 0, 0, 10, INK, null, 0);
        ctx.restore();
        label(ctx, tag, cx2, 1100, { size: 38, fill: i ? TEAL : RED, font: 'Nunito', p: pop(u, 1.0 + i * 0.3) });
      });
      // speed lines on the fast clock
      if (true) for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = SKY; ctx.lineWidth = 7;
        const yy = 860 + i * 70;
        ctx.beginPath(); ctx.moveTo(180, yy); ctx.lineTo(180 + ((t * 300 + i * 90) % 120), yy); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // phone with GPS pin
      const ph2 = pop(u, 2.6);
      if (ph2 > 0.01) {
        ctx.save(); ctx.translate(540, 1330); ctx.scale(ph2, ph2);
        fillRR(ctx, -70, -110, 140, 220, 22, WHITE, INK, 8);
        circle(ctx, 0, -10, 40, '#F26B5E', INK, 6);
        circle(ctx, 0, -10, 14, WHITE, INK, 4);
        ctx.strokeStyle = SKY; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-40, 60); ctx.quadraticCurveTo(0, 30, 40, 60); ctx.stroke();
        ctx.restore();
      }
      card(ctx, 260, 1440, 620, 100, 'TU GPS LO CORRIGE A DIARIO', { fill: WHITE, border: BLUE, txtFill: BLUE, size: 42, p: pop(u, 3.2) });
      mia(ctx, 120, 1470, 0.85, { pose: 'point', face: 'grin', t, phase: 1.6, dir: 1 });
      globi(ctx, 950, 1220, 0.8, { mood: 'happy', t, phase: 1.6 });
      break;
    }
    case 'S1B': {
      const loopU = EV.loop - S.S1B.start;
      if (u < loopU) {
        label(ctx, 'AHORA, LO MÁS LOCO', 540, 240, { size: 66, fill: RED, glowC: 'rgba(213,43,30,0.6)', p: pop(u, 0.10) });
        // shelf + jars
        fillRR(ctx, 140, 1180, 800, 40, 12, BROWN, INK, 7);
        // big jar with brain
        ctx.save(); ctx.translate(430, 1000);
        fillRR(ctx, -120, -140, 240, 320, 40, 'rgba(214,238,250,0.75)', INK, 8);
        fillRR(ctx, -60, -190, 120, 60, 14, 'rgba(214,238,250,0.9)', INK, 7);
        brain(ctx, 0, 20, 62, t, { face: true });
        for (let i = 0; i < 4; i++) {
          const ph = (t * 0.7 + i * 0.25) % 1;
          circle(ctx, -60 + i * 36 + Math.sin(t * 2 + i) * 8, 120 - ph * 200, 6 + ph * 6, '#C9ECFA', INK, 2);
        }
        ctx.restore();
        // two smaller jars
        [[700, 0.8], [860, 0.65]].forEach(([jx, js], i) => {
          ctx.save(); ctx.translate(jx, 1180 - 160 * js);
          fillRR(ctx, -95 * js, -110 * js, 190 * js, 250 * js, 30 * js, 'rgba(214,238,250,0.7)', INK, 7);
          brain(ctx, 0, 20 * js, 52 * js, t + i, { face: false });
          ctx.restore();
        });
        odometer(ctx, u, 3.0, 4.2, 6, 790, 480, { size: 96, fill: RED, suffix: ' DÉCADAS' });
        stamp(ctx, u, EV.cerebro - S.S1B.start, 540, 660, 'SIN PERMISO', { w: 480, h: 140, fill: RED });
        mia(ctx, 150, 1500, 1.0, { pose: 'gasp', face: 'gasp', t, phase: 0.2, dir: 1 });
        globi(ctx, 900, 1420, 1.0, { mood: 'scared', t, phase: 2.6 });
      } else {
        // LOOP: same composition as H, stamp about to slam
        const lu = u - loopU;
        label(ctx, 'LAS 10 MENTES MÁS BRILLANTES', 540, 220, { size: 58, fill: BLUE, glowC: 'rgba(93,184,255,0.6)', p: eout(seg(lu, 0.15, 0.6)) });
        brain(ctx, 540, 800, 210, t);
        for (let i = 0; i < 3; i++) {
          const a = t * 1.4 + i * 2.1;
          const qx = 540 + Math.cos(a) * 320, qy = 800 + Math.sin(a) * 120;
          ctx.save(); ctx.translate(qx, qy); ctx.rotate(Math.sin(a) * 0.2);
          text(ctx, '?', 0, 0, { size: 76, fill: [BLUE, ORANGE, GREEN][i], base: 'middle', glowColor: 'rgba(93,184,255,0.5)' });
          ctx.restore();
        }
        const tremble = Math.sin(t * 30) * 3 * clamp(lu, 0, 1);
        ctx.save(); ctx.translate(540 + tremble, lerp(160, 1140, clamp(lu / 1.8, 0, 1))); ctx.rotate(-0.12);
        fillRR(ctx, -280, -75, 560, 150, 24, RED, INK, 10);
        fillRR(ctx, -266, -61, 532, 122, 16, null, WHITE, 6);
        text(ctx, '¿QUIÉN ES EL Nº1?', 0, 0, { size: 64, fill: WHITE, stroke: null, base: 'middle' });
        ctx.restore();
        mia(ctx, 165, 1490, 1.45, { pose: 'gasp', face: 'gasp', t, phase: 0, dir: 1 });
        globi(ctx, 900, 1360, 1.3, { mood: 'scared', t, phase: 2.2 });
      }
      break;
    }
  }
}

// ---------- frame ----------
function frame(ctx, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  let shot = SHOTS[0];
  for (const s of SHOTS) if (t >= s.start && t < s.end) shot = s;
  const u = t - shot.start;
  const kinds = { H: 'day', S10: 'cream', S9: 'day', S8: 'cream', DEB: 'day', S7: 'day', S6: 'cream', S5: 'day', S4: 'cream', S3: 'day', S2: 'cream', S1A: 'day', S1B: 'cream' };
  const cam = { cx: 0, cy: 0, zoom: 1 };
  bg(ctx, t, cam, kinds[shot.id] || 'day');
  const whip = whipPan(ctx, u);
  const [sx, sy] = shakeOf(t);
  ctx.save();
  ctx.translate(-whip + sx, sy);
  drawShot(ctx, shot.id, u, t);
  ctx.restore();
  if (shot.id === 'S6') sweepGears(ctx, u);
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
    const tag = args[args.indexOf('--tag') + 1] || 'm1';
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    for (const tt of times) {
      frame(ctx, tt);
      const f = path.join(outdir, `${tag}_${String(tt).replace('.', '_')}.png`);
      fs.writeFileSync(f, canvas.toBuffer('image/png'));
      console.log(f);
    }
    console.log('render_di_mentes ready');
  }
}
main().catch(e => { console.error(e); process.exit(1); });
