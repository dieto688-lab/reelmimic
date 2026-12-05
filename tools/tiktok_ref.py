#!/usr/bin/env python3
"""Analiza un video de TikTok de referencia en un runner de GitHub Actions:
descarga el MP4 (via API publica de tikwm), extrae audio + frames,
transcribe con faster-whisper (ES, word-level) y publica:
  - metadatos, transcript segmentado y word-level en el LOG (texto)
  - hojas de contacto de frames en el LOG (base64, para vision desde el sandbox)
Todo en texto plano por log: evita la descarga de artefactos binarios.
Uso: python tools/tiktok_ref.py <URL> [OUTDIR]
"""
import base64
import io
import json
import math
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

URL = sys.argv[1]
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "out_tiktok")
OUT.mkdir(parents=True, exist_ok=True)


def log(tag, data):
    """Imprime un bloque etiquetado por el log, por lineas de <=90k chars."""
    print(f"{tag}|START", flush=True)
    for k in range(0, len(data), 90000):
        print(f"{tag}|{k // 90000}|{data[k:k + 90000]}", flush=True)
    print(f"{tag}|END", flush=True)


def http_get(url, timeout=120):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


# 1) Resolver el MP4 con tikwm (firma fresca)
api = "https://www.tikwm.com/api/?url=" + urllib.parse.quote(URL, safe="")
d = json.loads(http_get(api).decode())["data"]
meta = {k: d.get(k) for k in ("id", "title", "duration", "play_count", "digg_count",
                              "comment_count", "share_count", "collect_count", "create_time")}
(OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
log("META", json.dumps(meta, ensure_ascii=False))

# 2) Descargar video + audio wav + frames
(OUT / "video.mp4").write_bytes(http_get(d["play"], timeout=600))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(OUT / "video.mp4"),
                "-ar", "16000", "-ac", "1", str(OUT / "audio.wav")], check=True)
frames_dir = OUT / "frames"
frames_dir.mkdir(exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(OUT / "video.mp4"),
                "-vf", "fps=0.5,scale=270:480", "-q:v", "4", str(frames_dir / "f%05d.jpg")], check=True)

# 3) Transcripcion con word-level timestamps
from faster_whisper import WhisperModel  # noqa: E402

model = WhisperModel("small", device="cpu", compute_type="int8")
segs, info = model.transcribe(str(OUT / "audio.wav"), language="es", word_timestamps=True,
                              vad_filter=True, initial_prompt="Koko, gorila, gatito, All Ball, Penny Patterson, curiosidades de animales.")
lines, words = [], []
for s in segs:
    lines.append({"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()})
    for w in (s.words or []):
        if w.word.strip():
            words.append({"w": w.word.strip(), "s": round(w.start, 2)})
(OUT / "transcript.json").write_text(json.dumps({"segments": lines, "words": words},
                                                ensure_ascii=False), encoding="utf-8")
txt = "\n".join(f"[{l['start']:7.2f} - {l['end']:7.2f}] {l['text']}" for l in lines)
log("TRANS", txt)
log("WORDS", json.dumps(words, ensure_ascii=False, separators=(",", ":")))

# 4) Hojas de contacto 5x4 (20 frames por hoja)
from PIL import Image  # noqa: E402

files = sorted(frames_dir.glob("*.jpg"))
W, H, PER = 270, 480, 20
n_sheets = max(1, math.ceil(len(files) / PER))
for si in range(n_sheets):
    chunk = files[si * PER:(si + 1) * PER]
    sheet = Image.new("RGB", (W * 5, H * 4))
    for i, f in enumerate(chunk):
        sheet.paste(Image.open(f), ((i % 5) * W, (i // 5) * H))
    bio = io.BytesIO()
    sheet.save(bio, "JPEG", quality=60)
    b64 = base64.b64encode(bio.getvalue()).decode()
    log(f"SHEET{si}", b64)
print(f"DONE|frames={len(files)}|sheets={n_sheets}", flush=True)
