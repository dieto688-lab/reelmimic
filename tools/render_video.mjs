#!/usr/bin/env node
/*
 * render_video.mjs — Skia frame renderer for the «Ambulancia en rojo» clone.
 * Replaces HyperFrames (no Chrome/libs in this sandbox): draws every 1080x1920@30 frame
 * from build/timeline.json + plan.json, pipes raw frames to ffmpeg (libx264).
 *
 * Modes:
 *   node render_video.mjs --video                → out/video_silent.mp4
 *   node render_video.mjs --at 3.0,19.0 --outdir out/check
 *   node render_video.mjs --range 18.4:19.6:0.1 --outdir out/check --tag p1
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = '/home/user/reelmimic/projects/ambulancia-rojo';
const TOOL = '/home/user/reelmimic/tools';
const FF = execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();

const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json'), 'utf8'));
const SHOTS = tl.shots;
const EV = tl.events;
const W = tl.width, H = tl.height, FPS = tl.fps, TOTAL = tl.total;

for (const f of ['Baloo2-ExtraBold.ttf', 'Nunito-ExtraBold.ttf', 'Nunito-Black.ttf'])
  GlobalFonts.registerFromPath(path.join(TOOL, 'fonts', f), f.split('-')[0]);

// ---------- palette ----------
const CREAM = '#F6EBDD', INK = '#212842', RED = '#E23E2B', AMBER = '#FFB03A',
  TEAL = '#35A6A0', BLUE = '#3D7EEB', WHITE = '#FFFFFF', GREEN = '#3FA65C',
  ROAD = '#B9AFA3', SIDEWALK = '#E3D3BC', MUTED = '#B9B2A6', CARD = '#FFFDF8';
const BLD = ['#E5D5BE', '#DBC7A9', '#CFE0DB', '#E8C9A6'];

// ---------- easing ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eo = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }; // inOut cubic
const eout = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const eback = t => { const c = 1.9; t = clamp(t, 0, 1); const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);

// ---------- draw helpers ----------
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, fill, stroke = null, lw = 8) {
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function circle(ctx, x, y, r, fill, stroke = null, lw = 7) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function text(ctx, str, x, y, { size = 60, font = 'Baloo2', fill = INK, stroke = null, sw = 10, align = 'center', base = 'alphabetic', weight = '' } = {}) {
  ctx.font = `${weight} ${size}px "${font}"`;
  ctx.textAlign = align; ctx.textBaseline = base;
  if (stroke) { ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
function pop(u, t0, dur = 0.32) { return eback(seg(u, t0, t0 + dur)); } // scale 0→1 with overshoot

// side-view car; w = body width; face 1 → right
function car(ctx, x, y, w, { color = TEAL, rot = 0, face = 1, squash = 0, glass = true } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); ctx.rotate(rot);
  const h = w * 0.42, r = w * 0.115;
  // shadow
  ctx.beginPath(); ctx.ellipse(0, h * 0.52 + r * 0.85, w * 0.52, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(33,40,66,0.13)'; ctx.fill();
  const bodyY = squash * h * 0.5;
  ctx.save(); ctx.translate(0, bodyY);
  // body
  fillRR(ctx, -w / 2, -h / 2, w, h, h * 0.42, color, INK, 8);
  // cabin
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h / 2);
  ctx.quadraticCurveTo(-w * 0.18, -h / 2 - w * 0.30, -w * 0.02, -h / 2 - w * 0.30);
  ctx.lineTo(w * 0.22, -h / 2 - w * 0.06);
  ctx.lineTo(w * 0.30, -h / 2);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
  // windshield/window
  if (glass) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.21, -h / 2 - 2);
    ctx.quadraticCurveTo(-w * 0.15, -h / 2 - w * 0.24, -w * 0.03, -h / 2 - w * 0.24);
    ctx.lineTo(w * 0.17, -h / 2 - w * 0.06);
    ctx.lineTo(w * 0.24, -h / 2 - 2);
    ctx.closePath();
    ctx.fillStyle = '#DCEFEA'; ctx.fill(); ctx.lineWidth = 6; ctx.stroke();
    // eye
    const ex = w * 0.08, ey = -h / 2 - w * 0.12;
    circle(ctx, ex, ey, w * 0.052, WHITE, INK, 5);
    circle(ctx, ex + w * 0.016, ey + w * 0.006, w * 0.022, INK);
  }
  // wheels
  for (const wx of [-w * 0.28, w * 0.28]) {
    circle(ctx, wx, h / 2, r, INK);
    circle(ctx, wx, h / 2, r * 0.45, CREAM);
  }
  ctx.restore(); ctx.restore();
}
// side-view ambulance
function ambulance(ctx, x, y, w, { rot = 0, beacon = true, t = 0, face = 1, waves = false } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); ctx.rotate(rot);
  const h = w * 0.52, r = w * 0.10;
  ctx.beginPath(); ctx.ellipse(0, h * 0.5 + r * 0.9, w * 0.52, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(33,40,66,0.13)'; ctx.fill();
  if (beacon) { // halos behind body
    const ph = (t * 2.4) % 1;
    for (let i = 0; i < 2; i++) {
      const rr2 = w * (0.16 + 0.16 * ((ph + i * 0.5) % 1));
      ctx.beginPath(); ctx.arc(-w * 0.18, -h / 2 - w * 0.10, rr2, Math.PI, 0);
      ctx.strokeStyle = ((Math.floor(t * 2.4) + i) % 2) ? 'rgba(61,126,235,0.55)' : 'rgba(226,62,43,0.5)';
      ctx.lineWidth = 9; ctx.stroke();
    }
  }
  fillRR(ctx, -w / 2, -h / 2, w, h, w * 0.09, WHITE, INK, 8);
  // cabin slope front
  ctx.beginPath();
  ctx.moveTo(w * 0.30, -h / 2);
  ctx.quadraticCurveTo(w * 0.40, -h / 2 + 4, w * 0.44, -h / 2 + h * 0.34);
  ctx.lineTo(w / 2, -h / 2 + h * 0.36);
  ctx.lineTo(w / 2, -h / 2);
  ctx.closePath(); ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 8; ctx.stroke();
  // windshield + eye
  ctx.beginPath();
  ctx.moveTo(w * 0.32, -h / 2 - 2);
  ctx.quadraticCurveTo(w * 0.40, -h / 2 + h * 0.10, w * 0.44, -h / 2 + h * 0.30);
  ctx.lineTo(w * 0.47, -h / 2 + h * 0.10); ctx.lineTo(w * 0.47, -h / 2 - 2); ctx.closePath();
  ctx.fillStyle = '#DCEFEA'; ctx.fill(); ctx.lineWidth = 6; ctx.stroke();
  circle(ctx, w * 0.375, -h / 2 + h * 0.14, w * 0.045, WHITE, INK, 4);
  circle(ctx, w * 0.385, -h / 2 + h * 0.15, w * 0.018, INK);
  // red stripe + cross
  ctx.fillStyle = RED; rr(ctx, -w / 2 + 6, h * 0.12, w - 12, h * 0.14, 6); ctx.fill();
  const cx = -w * 0.22, cy = -h * 0.10, cr = w * 0.075;
  ctx.fillStyle = RED;
  rr(ctx, cx - cr * 0.32, cy - cr, cr * 0.64, cr * 2, cr * 0.2); ctx.fill();
  rr(ctx, cx - cr, cy - cr * 0.32, cr * 2, cr * 0.64, cr * 0.2); ctx.fill();
  // beacon box
  fillRR(ctx, -w * 0.28, -h / 2 - w * 0.10, w * 0.2, w * 0.10, 6, BLUE, INK, 6);
  // wheels
  for (const wx of [-w * 0.27, w * 0.26]) { circle(ctx, wx, h / 2, r, INK); circle(ctx, wx, h / 2, r * 0.45, CREAM); }
  if (waves) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.6 + i * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(-w * 0.18, -h / 2 - w * 0.10, w * (0.2 + 0.22 * ph), Math.PI * 1.05, Math.PI * 1.85);
      ctx.strokeStyle = `rgba(33,40,66,${0.5 * (1 - ph)})`; ctx.lineWidth = 7; ctx.stroke();
    }
  }
  ctx.restore();
}
function trafficLight(ctx, x, y, s, { scale = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  fillRR(ctx, -9, 0, 18, 150, 8, INK); // pole
  fillRR(ctx, -52, -210, 104, 220, 26, INK);
  const cols = [RED, AMBER, GREEN];
  cols.forEach((c, i) => {
    const on = (s === 'red' && i === 0) || (s === 'green' && i === 2);
    if (on) { ctx.beginPath(); ctx.arc(0, -160 + i * 74, 46, 0, Math.PI * 2); ctx.fillStyle = c + '55'; ctx.fill(); }
    circle(ctx, 0, -160 + i * 74, 30, on ? c : '#3A4160');
  });
  ctx.restore();
}
function person(ctx, x, y, r, color) {
  circle(ctx, x, y - r * 1.15, r * 0.62, color, INK, 5);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.72, y + r * 0.85);
  ctx.quadraticCurveTo(x, y - r * 0.45, x + r * 0.72, y + r * 0.85);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
}
function checkMark(ctx, x, y, r, u0, u) {
  const p = pop(u, u0, 0.3); if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  circle(ctx, 0, 0, r, GREEN, WHITE, 6);
  ctx.beginPath(); ctx.moveTo(-r * 0.42, r * 0.05); ctx.lineTo(-r * 0.08, r * 0.42); ctx.lineTo(r * 0.46, -r * 0.35);
  ctx.lineWidth = r * 0.22; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = WHITE; ctx.stroke();
  ctx.restore();
}
function crossMark(ctx, x, y, r, u0, u) {
  const p = pop(u, u0, 0.28); if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  circle(ctx, 0, 0, r, RED, WHITE, 6);
  ctx.lineWidth = r * 0.24; ctx.lineCap = 'round'; ctx.strokeStyle = WHITE;
  ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.35); ctx.lineTo(r * 0.35, r * 0.35);
  ctx.moveTo(r * 0.35, -r * 0.35); ctx.lineTo(-r * 0.35, r * 0.35); ctx.stroke();
  ctx.restore();
}
function dashes(ctx, x1, y1, x2, y2, { n = 6, len = 26, gap = 20, color = CREAM, lw = 10, phase = 0 } = {}) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const s = i * (len + gap) + (phase % (len + gap));
    if (s > L) break;
    const e = Math.min(s + len, L);
    ctx.beginPath(); ctx.moveTo(x1 + ux * s, y1 + uy * s); ctx.lineTo(x1 + ux * e, y1 + uy * e); ctx.stroke();
  }
}
function buildings(ctx, y0, y1, seed = 0) {
  let x = -60, i = 0;
  const rnd = (n) => { const v = Math.sin(seed * 91.7 + n * 37.13) * 43758.5453; return v - Math.floor(v); };
  while (x < W + 60) {
    const bw = 150 + rnd(i) * 160, bh = (y1 - y0) * (0.45 + rnd(i + 9) * 0.5);
    fillRR(ctx, x, y1 - bh, bw, bh, 22, BLD[i % 4]);
    // windows
    ctx.fillStyle = 'rgba(33,40,66,0.16)';
    for (let wx = x + 22; wx < x + bw - 30; wx += 46)
      for (let wy = y1 - bh + 26; wy < y1 - 34; wy += 62) rr(ctx, wx, wy, 24, 34, 6), ctx.fill();
    x += bw + 26; i++;
  }
}

// ---------- street scene (side view) ----------
function street(ctx, u, opts = {}) {
  const { farLane = false } = opts;
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  buildings(ctx, 260, 1020, opts.seed ?? 1);
  fillRR(ctx, -40, 1020, W + 80, 130, 0, SIDEWALK);
  ctx.fillStyle = 'rgba(33,40,66,0.10)';
  for (let x = 30; x < W; x += 120) ctx.fillRect(x, 1085, 70, 10);
  const roadY = farLane ? 1140 : 1180;
  ctx.fillStyle = ROAD; ctx.fillRect(-40, roadY, W + 80, farLane ? 230 : 400);
  ctx.fillStyle = 'rgba(33,40,66,0.18)';
  ctx.fillRect(-40, roadY, W + 80, 12); ctx.fillRect(-40, roadY + (farLane ? 222 : 392), W + 80, 10);
  dashes(ctx, -40, roadY + (farLane ? 112 : 190), W + 40, roadY + (farLane ? 112 : 190), { n: 9, len: 60, gap: 58, lw: 12 });
  if (farLane) { ctx.fillStyle = ROAD; ctx.fillRect(-40, 1395, W + 80, 190); ctx.fillStyle = 'rgba(33,40,66,0.18)'; ctx.fillRect(-40, 1395, W + 80, 12); ctx.fillRect(-40, 1573, W + 80, 10); dashes(ctx, -40, 1490, W + 40, 1490, { n: 9, len: 60, gap: 58, lw: 12 }); }
}

// top-down intersection for C4
function intersection(ctx, u) {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  // corner blocks
  const corner = (x, y) => { fillRR(ctx, x, y, 300, 300, 26, '#E7D7C0'); fillRR(ctx, x + 40, y + 40, 110, 110, 18, BLD[1]); fillRR(ctx, x + 170, y + 70, 90, 90, 18, BLD[2]); };
  corner(0, 130); corner(780, 130); corner(0, 1490); corner(780, 1490);
  ctx.fillStyle = ROAD;
  ctx.fillRect(340, 90, 400, 1740);      // vertical road
  ctx.fillRect(40, 760, 1000, 400);      // horizontal road
  ctx.fillStyle = 'rgba(33,40,66,0.16)';
  ctx.fillRect(340, 90, 12, 1740); ctx.fillRect(728, 90, 12, 1740);
  ctx.fillRect(40, 760, 1000, 12); ctx.fillRect(40, 1148, 1000, 12);
  dashes(ctx, 540, 100, 540, 750, { n: 4, len: 56, gap: 46, lw: 12 });
  dashes(ctx, 540, 1170, 540, 1820, { n: 4, len: 56, gap: 46, lw: 12 });
  dashes(ctx, 60, 960, 330, 960, { n: 2, len: 56, gap: 46, lw: 12 });
  dashes(ctx, 750, 960, 1020, 960, { n: 2, len: 56, gap: 46, lw: 12 });
  // crosswalk stripes
  ctx.fillStyle = 'rgba(255,253,248,0.85)';
  for (let i = 0; i < 5; i++) { ctx.fillRect(356 + i * 76, 690, 44, 56); ctx.fillRect(356 + i * 76, 1174, 44, 56); }
  for (let i = 0; i < 4; i++) { ctx.fillRect(70, 786 + i * 76, 56, 44); ctx.fillRect(954, 786 + i * 76, 56, 44); }
}
function carTop(ctx, x, y, w, h, color, rot = 0, beacon = false, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.ellipse(0, h * 0.08, w * 0.62, h * 0.56, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(33,40,66,0.14)'; ctx.fill();
  fillRR(ctx, -w / 2, -h / 2, w, h, h * 0.36, color, INK, 8);
  fillRR(ctx, -w * 0.30, -h * 0.34, w * 0.60, h * 0.24, 10, '#DCEFEA', INK, 5); // windshield band
  fillRR(ctx, -w * 0.30, h * 0.10, w * 0.60, h * 0.20, 10, '#DCEFEA', INK, 5);  // rear window
  if (beacon) {
    const ph = (t * 2.4) % 1;
    ctx.beginPath(); ctx.arc(0, 0, w * (0.3 + 0.5 * ph), 0, Math.PI * 2);
    ctx.strokeStyle = (Math.floor(t * 2.4) % 2) ? 'rgba(61,126,235,0.5)' : 'rgba(226,62,43,0.45)';
    ctx.lineWidth = 10; ctx.stroke();
    circle(ctx, 0, 0, w * 0.14, BLUE, INK, 5);
  }
  ctx.restore();
}

// ---------- captions ----------
function drawCaptions(ctx, t) {
  let cur = null;
  for (const s of SHOTS) for (const c of s.captions) if (t >= c.t0 && t < c.t1) cur = c;
  if (!cur) return;
  const age = t - cur.t0;
  const p = eout(seg(age, 0, 0.14));
  ctx.save();
  ctx.translate(W / 2, 1690); ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
  ctx.globalAlpha = p;
  text(ctx, cur.text, 0, 0, { size: 66, fill: WHITE, stroke: INK, sw: 14, base: 'middle' });
  ctx.restore();
}
// badge circle with number
function badge(ctx, x, y, r, n, u0, u) {
  const p = pop(u, u0, 0.34); if (p <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  circle(ctx, 0, 0, r, INK, CREAM, 0);
  circle(ctx, 0, 0, r * 0.84, '#2C3556');
  text(ctx, String(n), 0, r * 0.02, { size: r * 1.1, fill: CREAM, base: 'middle' });
  ctx.restore();
}
function card(ctx, x, y, w, h, p = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
  fillRR(ctx, -w / 2 + 14, -h / 2 + 18, w, h, 34, 'rgba(33,40,66,0.12)');
  fillRR(ctx, -w / 2, -h / 2, w, h, 34, CARD, INK, 9);
  ctx.restore();
}

// ---------- per-shot scenes ----------
function drawShot(ctx, id, u, t) {
  switch (id) {
    case 'C1': {
      street(ctx, u, { seed: 1 });
      trafficLight(ctx, 905, 1020, 'red');
      // stop line (across near lane)
      ctx.fillStyle = 'rgba(255,253,248,0.95)'; ctx.fillRect(770, 1210, 44, 350);
      // our car stopped behind line, facing right
      const bounce = (u > 3.1 && u < 4.2) ? -Math.sin((u - 3.1) * 16) * 9 * Math.exp(-(u - 3.1) * 5) : 0;
      car(ctx, 520, 1352 + bounce, 310, { color: TEAL });
      // ambulance enters from left
      const ax = lerp(-420, 150, eout(seg(u, 1.0, 2.6)));
      if (u > 0.9) ambulance(ctx, ax, 1252, 360, { t: u, waves: true });
      // tension arrow
      if (u > 3.2) {
        const a = eout(seg(u, 3.2, 3.7));
        ctx.save(); ctx.globalAlpha = a;
        dashes(ctx, 150, 1170, 355, 1170, { n: 3, len: 34, gap: 22, color: RED, lw: 12, phase: u * 90 });
        ctx.beginPath(); ctx.moveTo(370, 1170); ctx.lineTo(326, 1146); ctx.lineTo(326, 1194); ctx.closePath();
        ctx.fillStyle = RED; ctx.fill(); ctx.restore();
      }
      break;
    }
    case 'C2': {
      const whip = 1 - eout(seg(u, 0, 0.3));
      ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
      // left panel: our car wants to advance
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, 540, H); ctx.clip();
      ctx.translate(-whip * 130, 0);
      fillRR(ctx, -40, 1010, 620, 140, 0, SIDEWALK);
      ctx.fillStyle = ROAD; ctx.fillRect(-40, 1150, 620, 330);
      ctx.fillStyle = 'rgba(33,40,66,0.18)'; ctx.fillRect(-40, 1150, 620, 12); ctx.fillRect(-40, 1468, 620, 10);
      dashes(ctx, -40, 1330, 580, 1330, { n: 4, len: 52, gap: 50, lw: 12 });
      car(ctx, 250, 1330, 300, { color: TEAL, rot: -0.055 }); // leaning forward (nose up toward right)
      // green arrow bouncing
      const bob = Math.sin(u * 6) * 14;
      ctx.save(); ctx.translate(430, 780 + bob);
      ctx.beginPath(); ctx.moveTo(-46, -40); ctx.lineTo(24, -40); ctx.lineTo(24, -78); ctx.lineTo(86, 0);
      ctx.lineTo(24, 78); ctx.lineTo(24, 40); ctx.lineTo(-46, 40); ctx.closePath();
      ctx.fillStyle = GREEN; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      crossMark(ctx, 430, 780, 74, 4.9, u);
      ctx.restore();
      // right panel: cross street has green
      ctx.save();
      ctx.beginPath(); ctx.rect(540, 0, 540, H); ctx.clip();
      ctx.translate(whip * 130, 0);
      fillRR(ctx, 540, 1010, 580, 140, 0, SIDEWALK);
      ctx.fillStyle = ROAD; ctx.fillRect(540, 1150, 580, 330);
      ctx.fillStyle = 'rgba(33,40,66,0.18)'; ctx.fillRect(540, 1150, 580, 12); ctx.fillRect(540, 1468, 580, 10);
      trafficLight(ctx, 1005, 1010, 'green', { scale: 0.85 });
      const ox = lerp(1180, 300, eo(seg(u, 2.9, 4.0)));
      if (u > 2.7) {
        // speed lines
        ctx.strokeStyle = 'rgba(33,40,66,0.28)'; ctx.lineWidth = 8;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(ox + 210 + i * 36, 1268 + i * 26); ctx.lineTo(ox + 320 + i * 36, 1268 + i * 26); ctx.stroke(); }
        car(ctx, ox, 1300, 290, { color: '#E8833A' });
      } else text(ctx, 'TIENE VERDE', 770, 745, { size: 46, fill: '#3A4160', font: 'Nunito', weight: '900' });
      ctx.restore();
      // divider
      ctx.setLineDash([34, 26]); ctx.lineWidth = 16; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.moveTo(540, 160); ctx.lineTo(540, H - 160); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'TÚ', 270, 320, { size: 84, fill: INK, font: 'Baloo2' });
      text(ctx, 'LA OTRA CALLE', 810, 320, { size: 60, fill: INK, font: 'Baloo2' });
      break;
    }
    case 'C3': {
      street(ctx, u, { seed: 3 });
      // big close-up car, windows up
      const cs = lerp(1.55, 1.62, seg(u, 0, 5.5));
      ctx.save(); ctx.translate(540, 800); ctx.scale(cs, cs);
      car(ctx, 0, 0, 420, { color: TEAL, glass: true });
      ctx.restore();
      // siren arcs bouncing off roof
      for (let i = 0; i < 3; i++) {
        const ph = (u * 1.5 + i * 0.33) % 1;
        const ay = 320 - 190 * Math.sin(Math.PI * ph); // arc approaching roof from top-left
        ctx.beginPath(); ctx.arc(180 + i * 90, ay + 120, 60, Math.PI * 0.9, Math.PI * 1.9);
        ctx.strokeStyle = `rgba(33,40,66,${0.45 * (1 - ph)})`; ctx.lineWidth = 8; ctx.stroke();
        if (ph > 0.86) crossMark(ctx, 210 + i * 90, 470, 34, ph - 0.86, 1);
      }
      text(ctx, 'CON LOS VIDRIOS ARRIBA…', 540, 330, { size: 54, fill: '#3A4160', font: 'Nunito', weight: '900' });
      // stat card at punch
      const cp = pop(u, 3.0, 0.42);
      if (cp > 0.01) {
        ctx.save(); ctx.globalAlpha = clamp(cp * 1.6, 0, 1);
        card(ctx, 540, 1160, 900, 620, Math.min(cp, 1));
        text(ctx, '1 DE CADA 4', 540, 1060, { size: 108, fill: INK, font: 'Baloo2' });
        const px = [330, 470, 610, 750];
        px.forEach((x, i) => {
          person(ctx, x, 1240, 52, i === 0 ? TEAL : MUTED);
          if (i === 0) checkMark(ctx, x + 58, 1160, 34, 3.5, u);
          else text(ctx, '?', x + 42, 1176, { size: 46, fill: '#6E675B', font: 'Nunito', weight: '900' });
        });
        text(ctx, 'ACIERTA DE DÓNDE VIENE LA SIRENA', 540, 1400, { size: 30, fill: '#6E675B', font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      break;
    }
    case 'C4': {
      intersection(ctx, u);
      // our car crossing (moving up), gets hit at hit1
      const hU = EV.hit_P1 - SHOTS[3].start; // local hit time
      const cy = lerp(1210, 1000, eout(seg(u, 0.05, hU)));
      const tealRot = u > hU ? 0.10 : 0;
      carTop(ctx, 560, cy, 150, 250, TEAL, tealRot);
      // orange car entering from left
      const ox = lerp(60, 520, eout(seg(u, 0.05, hU)));
      if (u > hU) { // after crash: rotated, overlapping
        carTop(ctx, 470, 980, 230, 140, '#E8833A', -0.32);
      } else if (u > 0.05) carTop(ctx, ox, 960, 230, 140, '#E8833A', 0);
      // impact star + speed lines
      if (u > hU) {
        const ip = eout(seg(u, hU, hU + 0.22));
        ctx.save(); ctx.translate(520, 980); ctx.scale(ip, ip); ctx.rotate(u * 0.6);
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const ang = i * Math.PI / 6, r = i % 2 ? 52 : 128;
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = 'rgba(33,40,66,0.3)'; ctx.lineWidth = 9;
        for (let i = 0; i < 6; i++) {
          const ang = i * Math.PI / 3 + 0.3, r1 = 150 + (u - hU) * 220;
          ctx.beginPath(); ctx.moveTo(520 + Math.cos(ang) * r1 * 0.6, 980 + Math.sin(ang) * r1 * 0.6);
          ctx.lineTo(520 + Math.cos(ang) * r1, 980 + Math.sin(ang) * r1); ctx.stroke();
        }
      }
      // ambulance stuck behind (bottom)
      if (u > 0.9) {
        const ay = lerp(1850, 1330, eout(seg(u, 0.9, 1.75)));
        carTop(ctx, 560, ay, 210, 330, WHITE, 0, true, u);
        if (u > 2.6) carTop(ctx, 560, ay + 390, 180, 280, MUTED); // queued car
      }
      text(ctx, 'EL CRUCE SE TAPA', 540, 420, { size: 76, fill: WHITE, stroke: INK, sw: 14, font: 'Baloo2' });
      break;
    }
    case 'C5': {
      ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
      const p = pop(u, 0.12, 0.4);
      card(ctx, 540, 900, 920, 640, p);
      text(ctx, 'ESTO ES LO QUE', 540, 780, { size: 92, fill: INK, font: 'Baloo2' });
      text(ctx, 'SÍ FUNCIONA', 540, 940, { size: 112, fill: INK, font: 'Baloo2' });
      // amber underline trace
      const up = eout(seg(u, 0.55, 1.35));
      if (up > 0) { ctx.fillStyle = AMBER; rr(ctx, 540 - 320 * up, 1010, 640 * up, 26, 13); ctx.fill(); }
      checkMark(ctx, 540, 1180, 64, 1.45, u);
      break;
    }
    case 'C6': {
      street(ctx, u, { seed: 5 });
      badge(ctx, 150, 330, 96, 1, 0.25, u);
      // stop line
      ctx.fillStyle = 'rgba(255,253,248,0.95)'; ctx.fillRect(680, 1210, 44, 350);
      text(ctx, 'LÍNEA DE ALTO', 700, 1160, { size: 32, fill: '#5C5648', font: 'Nunito', weight: '900' });
      // car behind line (nose left of line)
      car(ctx, 430, 1352, 310, { color: TEAL });
      checkMark(ctx, 430, 1060, 62, 1.9, u);
      // ambulance crosses on red
      const ax = lerp(-460, 1400, eo(seg(u, 2.3, 3.6)));
      if (u > 2.2) {
        ambulance(ctx, ax, 1252, 360, { t: u, waves: true });
        text(ctx, 'ELLA SÍ PUEDE', ax - 40, 1050, { size: 40, fill: RED, font: 'Nunito', weight: '900' });
      }
      break;
    }
    case 'C7': {
      street(ctx, u, { seed: 7 });
      badge(ctx, 150, 330, 96, 2, 0.25, u);
      // curb / sidewalk block at right
      fillRR(ctx, 850, 950, 210, 250, 24, SIDEWALK, INK, 7);
      text(ctx, 'BANQUETA', 955, 1088, { size: 32, fill: '#5C5648', font: 'Nunito', weight: '900' });
      // car moves right (oríllarse)
      const cx2 = lerp(360, 660, eo(seg(u, 0.8, 2.4)));
      car(ctx, cx2, 1352, 310, { color: TEAL });
      // dashed curve arrow
      if (u > 0.8 && u < 3.2) {
        ctx.save(); ctx.globalAlpha = 0.9;
        dashes(ctx, cx2 + 180, 1230, cx2 + 260, 1150, { n: 2, len: 30, gap: 20, color: GREEN, lw: 10, phase: u * 80 });
        ctx.restore();
      }
      checkMark(ctx, cx2, 1060, 58, 2.6, u);
      // ambulance passes in free lane (far lane)
      const ax = lerp(-420, 1420, eo(seg(u, 2.0, 3.6)));
      if (u > 1.9) ambulance(ctx, ax, 1230, 300, { t: u, waves: true });
      // inset ✗/✓
      if (u > 2.7) {
        const p = pop(u, 2.7, 0.34);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        if (u < 3.7) {
          card(ctx, 810, 480, 460, 330, p);
          ctx.save(); ctx.translate(810, 480);
          car(ctx, 0, 60, 200, { color: TEAL, rot: 0.35 });
          crossMark(ctx, 150, -80, 46, 2.9, u); ctx.restore();
          text(ctx, '¿SUBIRSE?', 810, 320, { size: 40, fill: RED, font: 'Nunito', weight: '900' });
        } else {
          card(ctx, 810, 480, 460, 330, p);
          ctx.save(); ctx.translate(810, 480);
          car(ctx, -60, 60, 200, { color: TEAL });
          ambulance(ctx, 120, 20, 150, { t: u }); ctx.restore();
          checkMark(ctx, 960, 400, 46, 3.8, u);
          text(ctx, 'MEDIO METRO', 810, 320, { size: 40, fill: GREEN, font: 'Nunito', weight: '900' });
        }
        ctx.restore();
      }
      break;
    }
    case 'C8': {
      street(ctx, u, { farLane: u > 2.8, seed: 9 });
      badge(ctx, 150, 330, 96, 3, 0.25, u);
      // phase A ✗ hard braking
      if (u < 2.9) {
        const tilt = u > 0.8 ? -0.10 * Math.sin(Math.PI * clamp((u - 0.8) / 1.4, 0, 1)) : 0;
        car(ctx, 520, 1352, 310, { color: TEAL, rot: tilt });
        if (u > 0.9) { // brake marks
          ctx.strokeStyle = 'rgba(33,40,66,0.55)'; ctx.lineWidth = 14; ctx.lineCap = 'round';
          const ml = 90 * clamp((u - 0.9) / 0.8, 0, 1);
          ctx.beginPath(); ctx.moveTo(370 - ml, 1420); ctx.lineTo(370, 1420); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(370 - ml, 1462); ctx.lineTo(370, 1462); ctx.stroke();
        }
        if (u > 0.6) {
          const ax = lerp(-80, 190, eout(seg(u, 0.6, 1.6)));
          ambulance(ctx, ax, 1252, 360, { t: u, waves: true });
          if (u > 1.6) text(ctx, '¡¡ DEMASIADO CERCA !!', 700, 1120, { size: 44, fill: RED, font: 'Nunito', weight: '900' });
        }
        crossMark(ctx, 520, 1060, 58, 1.0, u);
      } else if (u < 5.6) {
        // phase B ✓ stay still, ambulance weaves past (far lane)
        car(ctx, 560, 1420, 310, { color: TEAL });
        const ax = lerp(-420, 1480, eo(seg(u, 2.9, 5.0)));
        ambulance(ctx, ax, 1235, 300, { t: u, waves: true });
        if (u > 3.6) text(ctx, 'SABE QUÉ VAS A HACER', 560, 1180, { size: 40, fill: '#5C5648', font: 'Nunito', weight: '900' });
        checkMark(ctx, 560, 1120, 60, 5.0, u);
      } else {
        // phase C card
        car(ctx, 560, 1480, 280, { color: TEAL });
        const p = eback(seg(u, 5.6, 6.1));
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1); ctx.translate(0, (1 - p) * 400);
        card(ctx, 540, 880, 940, 560, 1);
        checkMark(ctx, 540, 760, 84, 5.8, u);
        text(ctx, 'QUEDARTE QUIETO', 540, 930, { size: 88, fill: INK, font: 'Baloo2' });
        text(ctx, 'TAMBIÉN ABRE PASO', 540, 1050, { size: 60, fill: INK, font: 'Baloo2' });
        ctx.restore();
      }
      break;
    }
    case 'C9': {
      ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
      // header chip
      const hp = pop(u, 0.25, 0.36);
      ctx.save(); ctx.translate(540, 400); ctx.scale(hp, hp);
      fillRR(ctx, -400, -64, 800, 128, 30, INK);
      text(ctx, 'JAPÓN · 10 AÑOS DE DATOS', 0, 2, { size: 46, fill: CREAM, font: 'Nunito', weight: '900', base: 'middle' });
      ctx.restore();
      // grid of 10 crossings
      const gx = [180, 348, 516, 684, 852], gy = [700, 920];
      for (let i = 0; i < 10; i++) {
        const gp = pop(u, 1.0 + i * 0.23, 0.3);
        if (gp <= 0.01) continue;
        const x = gx[i % 5], y = gy[Math.floor(i / 5)];
        const red = u > EV.hit_P2 - SHOTS[8].start && i < 7;
        ctx.save(); ctx.translate(x, y); ctx.scale(gp, gp);
        fillRR(ctx, -62, -62, 124, 124, 22, red ? RED : (u > 3.6 ? '#9E968A' : CARD), INK, 7);
        // mini crossing glyph
        ctx.fillStyle = red ? WHITE : ROAD;
        ctx.fillRect(-44, -12, 88, 24); ctx.fillRect(-12, -44, 24, 88);
        ctx.restore();
      }
      // big cifra after punch
      const pp = pop(u, 3.45, 0.42);
      if (pp > 0.01) {
        ctx.save(); ctx.globalAlpha = clamp(pp, 0, 1);
        text(ctx, '7 DE CADA 10', 540, 1330, { size: 132, fill: INK, stroke: CREAM, sw: 16, font: 'Baloo2' });
        const up = eout(seg(u, 4.2, 5.4));
        if (up > 0) { ctx.fillStyle = RED; rr(ctx, 540 - 330 * up, 1395, 660 * up, 24, 12); ctx.fill(); }
        text(ctx, 'CHOQUES DE AMBULANCIA FUERON EN UN CRUCE', 540, 1500, { size: 34, fill: '#6E675B', font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      break;
    }
    case 'C10': {
      ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
      // license card
      const lp = pop(u, 0.2, 0.36);
      if (lp > 0.01) {
        ctx.save(); ctx.globalAlpha = clamp(lp, 0, 1);
        card(ctx, 540, 560, 760, 440, lp);
        text(ctx, 'TU LICENCIA', 540, 415, { size: 46, fill: INK, font: 'Nunito', weight: '900' });
        person(ctx, 310, 590, 66, TEAL);
        fillRR(ctx, 430, 500, 270, 26, 10, '#D8CDBB');
        fillRR(ctx, 430, 550, 200, 26, 10, '#D8CDBB');
        // points
        const dots = [450, 520, 590, 660, 730, 800];
        dots.forEach((x, i) => {
          const fly = i >= 3 ? eout(seg(u, 1.2 + (i - 3) * 0.14, 1.5 + (i - 3) * 0.14)) : 0;
          if (fly > 0 && fly < 1) {
            ctx.save(); ctx.globalAlpha = 1 - fly;
            circle(ctx, x + fly * 170, 640 - Math.sin(fly * Math.PI) * 170 - fly * 40, 20, INK);
            ctx.restore();
          } else if (fly === 0) circle(ctx, x, 640, 20, INK);
          else text(ctx, '✕', x + 170, 460, { size: 30, fill: RED, font: 'Nunito', weight: '900' });
        });
        ctx.restore();
      }
      // fine card + stamp
      if (u > 1.8) {
        const fp = eout(seg(u, 1.8, 2.15));
        ctx.save(); ctx.globalAlpha = clamp(fp, 0, 1); ctx.translate(0, (1 - fp) * 260);
        card(ctx, 540, 1130, 760, 380, 1);
        text(ctx, 'Y PUNTOS EN LA LICENCIA', 540, 1258, { size: 32, fill: '#6E675B', font: 'Nunito', weight: '900' });
        const sp = pop(u, 2.3, 0.3);
        if (sp > 0.01) {
          ctx.save(); ctx.translate(540, 1180); ctx.rotate(-0.09); ctx.scale(lerp(1.7, 1, sp), lerp(1.7, 1, sp));
          fillRR(ctx, -280, -90, 560, 180, 20, 'rgba(226,62,43,0.14)', RED, 12);
          text(ctx, 'MULTA', 0, 2, { size: 104, fill: RED, font: 'Baloo2', base: 'middle' });
          ctx.restore();
        }
        ctx.restore();
      }
      // mini light with ✗
      if (u > 3.2) {
        const mp = pop(u, 3.2, 0.3);
        ctx.save(); ctx.globalAlpha = clamp(mp, 0, 1);
        trafficLight(ctx, 850, 1650, 'red', { scale: 0.8 });
        crossMark(ctx, 950, 1420, 46, 3.3, u);
        ctx.restore();
      }
      break;
    }
    case 'C11': {
      street(ctx, u, { farLane: true, seed: 1 });
      trafficLight(ctx, 905, 1020, 'red');
      ctx.fillStyle = 'rgba(255,253,248,0.95)'; ctx.fillRect(770, 1395, 44, 170);
      const breathe = Math.sin(u * 2.4) * 4;
      car(ctx, 520, 1490 + breathe, 310, { color: TEAL });
      // ambulance passes through (far lane), calm
      const ax = lerp(-420, 1480, eo(seg(u, 0.4, 2.2)));
      if (u > 0.3) ambulance(ctx, ax, 1245, 300, { t: u, waves: true });
      // CTA bubble
      if (u > 2.55) {
        const p = pop(u, 2.55, 0.4);
        ctx.save(); ctx.globalAlpha = clamp(p, 0, 1);
        card(ctx, 540, 560, 880, 460, p);
        text(ctx, '¿QUÉ HICISTE TÚ', 540, 470, { size: 66, fill: INK, font: 'Baloo2' });
        text(ctx, 'LA ÚLTIMA VEZ?', 540, 580, { size: 66, fill: INK, font: 'Baloo2' });
        text(ctx, '👇 CUÉNTALO', 540, 690, { size: 44, fill: TEAL, font: 'Nunito', weight: '900' });
        ctx.restore();
      }
      text(ctx, 'ACUÉRDATE', 540, 300, { size: 72, fill: WHITE, stroke: INK, sw: 14, font: 'Baloo2' });
      break;
    }
  }
}

// ---------- camera ----------
function camera(ctx, id, u, t) {
  let zoom = 1, cx = 0, cy = 0;
  const shot = SHOTS.find(s => s.id === id);
  switch (id) {
    case 'C1': zoom = lerp(1.0, 1.12, eo(seg(u, 0, shot.dur))); cy = lerp(40, -60, eo(seg(u, 0, shot.dur))); break;
    case 'C2': {
      const whip = 1 - eout(seg(u, 0, 0.3));
      zoom = lerp(1.04, 1.08, eo(seg(u, 0, shot.dur)));
      cx = lerp(-30, 30, eo(seg(u, 0, shot.dur))) - whip * 110;
      break;
    }
    case 'C3':
      if (u < 3.0) { zoom = lerp(1.02, 1.06, seg(u, 0, 3.0)); cy = lerp(60, 10, seg(u, 0, 3.0)); }
      else if (u < 3.45) { zoom = lerp(1.06, 1.24, eback(seg(u, 3.0, 3.45))); cy = lerp(10, -40, eout(seg(u, 3.0, 3.45))); }
      else { zoom = lerp(1.24, 1.18, eout(seg(u, 3.45, 4.1))); cy = -40; }
      break;
    case 'C4': {
      zoom = lerp(1.05, 1.14, eo(seg(u, 0, shot.dur))); cy = lerp(0, -20, eo(seg(u, 0, shot.dur)));
      const hitU = EV.hit_P1 - shot.start;
      if (u >= hitU && u < hitU + 0.55) {
        const k = (u - hitU);
        const amp = 26 * Math.exp(-k * 6.5);
        cx += Math.sin(k * 18 * Math.PI * 2 * 0.318) * amp;
        cy += Math.cos(k * 15 * Math.PI * 2 * 0.318) * amp * 0.8;
      }
      break;
    }
    case 'C5': zoom = lerp(1.03, 1.06, eo(seg(u, 0, shot.dur))); break;
    case 'C6': zoom = lerp(1.02, 1.10, eo(seg(u, 0, shot.dur))); cx = lerp(-20, 10, eo(seg(u, 0, shot.dur))); break;
    case 'C7': zoom = lerp(1.03, 1.07, eo(seg(u, 0, shot.dur))); cx = lerp(-50, 50, eo(seg(u, 0, shot.dur))); break;
    case 'C8':
      zoom = lerp(1.0, 1.10, eo(seg(u, 0, shot.dur))); cy = lerp(30, -30, eo(seg(u, 0, shot.dur)));
      if (u > 1.35 && u < 1.7) { cx += Math.sin((u - 1.35) * 60) * 9 * (1 - (u - 1.35) / 0.35); }
      break;
    case 'C9':
      if (u < 3.45) { zoom = lerp(1.0, 1.06, seg(u, 0, 3.45)); cy = lerp(20, -10, seg(u, 0, 3.45)); }
      else if (u < 3.9) { zoom = lerp(1.06, 1.22, eback(seg(u, 3.45, 3.9))); }
      else { zoom = lerp(1.22, 1.16, eout(seg(u, 3.9, 4.6))); }
      break;
    case 'C10': zoom = lerp(1.01, 1.08, eo(seg(u, 0, shot.dur))); break;
    case 'C11': zoom = lerp(1.10, 1.0, eo(seg(u, 0, shot.dur))); cy = lerp(-40, 30, eo(seg(u, 0, shot.dur))); break;
  }
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2 - cx, -H / 2 - cy);
}

// ---------- overlays / transitions ----------
function overlays(ctx, id, u, t) {
  // C4 cool-down (desaturated slate multiply)
  if (id === 'C4') {
    const k = seg(u, 0.62, 1.5) * 0.38;
    if (k > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = k;
      ctx.fillStyle = '#C3CDDC'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }
  // C9 red tint after punch
  if (id === 'C9' && u > EV.hit_P2 - SHOTS[8].start) {
    ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = RED; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // C1 fade-in from cream
  if (id === 'C1' && u < 0.35) { ctx.globalAlpha = 1 - u / 0.35; ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  // C11 fade-out
  if (id === 'C11' && u > 3.43) { ctx.globalAlpha = clamp((u - 3.43) / 0.5, 0, 1); ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

// ---------- frame ----------
function renderFrame(t) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  const shot = SHOTS.find(s => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
  ctx.save();
  camera(ctx, shot.id, t - shot.start, t);
  drawShot(ctx, shot.id, t - shot.start, t);
  ctx.restore();
  overlays(ctx, shot.id, t - shot.start, t);
  drawCaptions(ctx, t);
  // progress-free, clean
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
  else {
    const [a, b, st] = arg('--range').split(':').map(Number);
    for (let t = a; t <= b + 1e-6; t += st) times.push(t);
  }
  const tag = arg('--tag', 'f');
  for (const t of times) {
    const buf = await renderFrame(t).encode('png');
    const p = path.join(outdir, `${tag}_${t.toFixed(2).replace('.', '_')}.png`);
    fs.writeFileSync(p, buf);
    console.log(p);
  }
}
console.log('render_video ready');
