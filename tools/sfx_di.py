#!/usr/bin/env python3
"""Synthesize the 'Datos imposibles' SFX set + bright BGM into a project's assets/audio.
Usage: python3 tools/sfx_di.py <project_root>"""
import sys, os
import numpy as np, wave, math

ROOT = sys.argv[1] if len(sys.argv) > 1 else "/home/user/reelmimic/projects/datos-imposibles-mentes"
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "assets/audio")
os.makedirs(OUT, exist_ok=True)
SR = 48000

def save(name, x, vol=1.0):
    x = np.asarray(x, np.float64); m = np.abs(x).max()
    if m > 0: x = x / m * 0.85 * vol
    w = wave.open(os.path.join(OUT, name + '.wav'), 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()

# pop: pitch-drop blip
n = int(0.12 * SR); f = np.linspace(900, 350, n)
x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-np.arange(n) / SR * 28); save('pop', x)
# sello/stamp: thud + click
n = int(0.30 * SR); t = np.arange(n) / SR
x = (np.sin(2 * np.pi * 90 * t) * np.exp(-t / 0.05) * 0.9 + np.random.RandomState(3).randn(n) * np.exp(-t / 0.012) * 0.5)
save('sello', x)
# hit
n = int(0.35 * SR); t = np.arange(n) / SR
x = (np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.07) + np.random.RandomState(5).randn(n) * np.exp(-t / 0.015) * 0.6)
save('hit', x * 0.9)
# boing
n = int(0.45 * SR); t = np.arange(n) / SR
fm = 260 * np.exp(-t * 6) + 120 * np.sin(t * 40) * np.exp(-t * 8)
x = np.sin(2 * np.pi * np.cumsum(np.maximum(fm, 60)) / SR) * np.exp(-t / 0.16); save('boing', x)
for name, f0 in [('ding', 1320), ('ding2', 990)]:
    n = int(0.9 * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f0 * t) + 0.5 * np.sin(2 * np.pi * f0 * 2.7 * t)) * np.exp(-t / 0.22); save(name, x)
for name, fc in [('tick', 1800), ('tick2', 2400)]:
    n = int(0.07 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * fc * t) * np.exp(-t / 0.012); save(name, x)
n = int(0.42 * SR); t = np.arange(n) / SR
x = np.random.RandomState(7).randn(n) * np.exp(-((t - 0.16) / 0.10) ** 2) * 0.8; save('whoosh', x, 0.9)
for name, dur in [('riser', 3.0), ('riser2', 2.0)]:
    n = int(dur * SR); t = np.arange(n) / SR
    f = np.linspace(180, 900, n)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + np.random.RandomState(9).randn(n) * 0.25
    x *= np.linspace(0.15, 1, n); save(name, x, 0.85)
n = int(0.5 * SR); x = np.zeros(n)
for i, f0 in enumerate([1568, 1976, 2637]):
    m = int(0.18 * SR); tt = np.arange(m) / SR
    i0 = int(i * 0.09 * SR); x[i0:i0 + m] += np.sin(2 * np.pi * f0 * tt) * np.exp(-tt / 0.05) * 0.6
save('sparkle', x)
n = int(0.25 * SR); f = np.linspace(300, 900, n)
x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-np.arange(n) / SR * 18); save('bubble', x)
n = int(0.5 * SR); t = np.arange(n) / SR
x = np.where((t % 0.16) < 0.08, np.sin(2 * np.pi * 880 * t), np.sin(2 * np.pi * 660 * t)) * np.exp(-t / 0.5) * 0.7
save('alarm', x)
# splash (bañera): noise burst + bubbles
n = int(0.5 * SR); t = np.arange(n) / SR
x = np.random.RandomState(13).randn(n) * np.exp(-t / 0.10) * 0.7
b = np.sin(2 * np.pi * np.linspace(500, 200, n) * t) * np.exp(-t / 0.25) * 0.3
save('splash', x + b)
# bgm_bright: 108 BPM marimba loop (38 bars ≈ 84 s)
bpm = 108; beat = 60 / bpm; bars = 38; total = bars * 4 * beat
N = int(total * SR); bg = np.zeros(N)
rng = np.random.RandomState(11)
chords = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]
def marimba(f, dur):
    n = int(dur * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 4 * tt) * np.exp(-tt / 0.05) + 0.2 * np.sin(2 * np.pi * f * 9.2 * tt) * np.exp(-tt / 0.03)
    return x * np.exp(-tt / 0.28)
step = beat / 2
for s in range(int(total / step)):
    tt0 = s * step; bar = int(s // 8); beat_i = int(s % 8)
    root = chords[bar % 4]; i0 = int(tt0 * SR)
    if beat_i % 2 == 0:
        f = 220 * 2 ** ((root[0] - 12) / 12)
        n = int(0.4 * SR); x = np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 9) * 0.5
        e = i0 + n
        if e <= N: bg[i0:e] += x
    note = root[(s * 3) % 3] + (12 if (s % 4 == 2 or s % 7 == 3) else 0)
    f = 220 * 2 ** (note / 12)
    m = marimba(f, 0.5) * 0.30; e = i0 + len(m)
    if e <= N: bg[i0:e] += m
    if s % 4 == 0:
        m2 = marimba(f * 2, 0.35) * 0.14; i2 = i0 + int(step * 0.5 * SR); e2 = i2 + len(m2)
        if e2 <= N: bg[i2:e2] += m2
for s in range(int(total / step)):
    if s % 2 == 1:
        i0 = int(s * step * SR); n = int(0.05 * SR)
        x = rng.randn(n) * np.exp(-np.arange(n) / SR * 60) * 0.08
        e = i0 + n
        if e <= N: bg[i0:e] += x
save('bgm_bright', bg, 0.8)
print('SFX + BGM ok in', OUT, '| bgm', round(len(bg) / SR, 1), 's')
