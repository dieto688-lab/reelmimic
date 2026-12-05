#!/usr/bin/env python3
"""Mix VO + BGM + SFX per build/timeline.json into out/mix.wav (48 kHz), peak-normalized.
Usage: python3 mix_audio.py [project_path]"""
import json, wave, os, sys
import numpy as np

ROOT = sys.argv[1] if len(sys.argv) > 1 else "/home/user/reelmimic/projects/ambulancia-rojo"
SR = 48000
tl = json.load(open(os.path.join(ROOT, "build/timeline.json")))
TOTAL = tl["total"] + 0.6
N = int(TOTAL * SR)
mix = np.zeros(N)

def load(p):
    w = wave.open(p)
    sr = w.getframerate(); n = w.getnframes(); ch = w.getnchannels()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
    if ch == 2: x = x.reshape(-1, 2).mean(axis=1)
    w.close()
    if sr != SR:  # linear resample
        t = np.arange(int(len(x) * SR / sr)) / SR
        x = np.interp(t, np.arange(len(x)) / sr, x)
    return x

def put(x, at, vol=1.0, fade_out=0.0, cut_at=None, fade_in=0.01):
    if cut_at is not None:
        x = x[: int((cut_at - at) * SR)]
    if len(x) == 0: return
    n = len(x); e = np.ones(n)
    ai = min(int(fade_in * SR), n // 2)
    if ai: e[:ai] = np.linspace(0, 1, ai)
    if fade_out > 0:
        fi = min(int(fade_out * SR), n)
        if fi: e[-fi:] *= np.linspace(1, 0, fi)
    i0 = int(at * SR); i1 = min(i0 + n, N)
    if i0 >= N: return
    mix[i0:i1] += x[: i1 - i0] * e[: i1 - i0] * vol

# BGM
bgm = load(os.path.join(ROOT, tl["audio"]["bgm"]["file"]))
put(bgm, 0, vol=tl["audio"]["bgm"]["vol"], fade_out=tl["audio"]["bgm"]["fade_out"], fade_in=0.4)

# VO
for s in tl["shots"]:
    vo = load(os.path.join(ROOT, tl["audio"]["vo_dir"], s["clip"] + ".wav"))
    off = int(s["clipOffset"] * SR)
    put(vo[off:], s["speechStart"], vol=1.0)

# SFX
for e in tl["sfx"]:
    x = load(os.path.join(ROOT, "assets/audio", e["sfx"] + ".wav"))
    if "dur" in e: x = x[: int(e["dur"] * SR)]
    put(x, e["at"], vol=e.get("vol", 1.0), fade_out=e.get("fade_out", 0.0), cut_at=e.get("cut_at"))

# normalize: RMS ≈ -16 dBFS, peak < 0.92
rms = np.sqrt((mix ** 2).mean())
gain = (10 ** (-16 / 20)) / max(rms, 1e-9)
mix *= gain
pk = np.abs(mix).max()
if pk > 0.92: mix *= 0.92 / pk
mix = np.clip(mix, -0.95, 0.95)
st = (np.stack([mix, mix], axis=1) * 32767).astype(np.int16)
w = wave.open(os.path.join(ROOT, "out/mix.wav"), "w")
w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes(st.tobytes()); w.close()
print(f"mix.wav {TOTAL:.2f}s  rms={np.sqrt((mix**2).mean()):.4f}  peak={np.abs(mix).max():.3f}")
