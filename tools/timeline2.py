#!/usr/bin/env python3
"""Timeline for projects/gravedad-plana (audio-driven, atempo 1.07 → ~84 s like the reference)."""
import json, os, wave

ROOT = "/home/user/reelmimic/projects/gravedad-plana"
VO = os.path.join(ROOT, "assets/audio/vo")

def dur(name):
    w = wave.open(os.path.join(VO, name + ".wav"))
    d = w.getnframes() / w.getframerate(); w.close(); return round(d, 4)

D = {k: dur(k) for k in ["g1","g2","g3","g4","g5","g6","g7","g8","g9","g10s11"]}

SHOTS = [
    ("G1","g1",0.45,0.25,0,None),
    ("G2","g2",0.30,0.20,0,None),
    ("G3","g3",0.30,0.20,0,None),
    ("G4","g4",0.30,0.25,0,None),
    ("G5","g5",0.40,0.55,0,None),
    ("G6","g6",0.30,0.20,0,None),
    ("G7","g7",0.30,0.30,0,None),
    ("G8","g8",0.30,0.25,0,None),
    ("G9","g9",0.30,0.20,0,None),
    ("G10","g10s11",0.35,0.30,0,8.14),
    ("G11","g10s11",0.25,1.20,8.14,None),
]
NARR = {
 "G1":"¿Y si la Tierra fuera plana? El problema no sería caerte por el borde: sería la gravedad.",
 "G2":"Porque la gravedad no tira hacia abajo, tira hacia el centro del planeta. En una esfera, el centro queda debajo de todos.",
 "G3":"Un disco no funciona así: tiene un único centro, justo en medio del disco.",
 "G4":"Si te acercas al borde, la gravedad deja de apuntar al suelo y apunta en diagonal, hacia ese centro.",
 "G5":"Caminar hacia el borde sería subir una cuesta cada vez más empinada. Y en el último metro colgarías del borde, con el espacio de lado.",
 "G6":"Hay otro detalle: cerca del centro, un disco atrae casi igual a un metro que a mil kilómetros de altura.",
 "G7":"En un planeta redondo la gravedad cae con la distancia al cuadrado. En un plano casi no cambia. Eso rompería las órbitas.",
 "G8":"Y el horizonte delataría: sobre una esfera se curva; sobre un disco verías la línea del borde, con el espacio de lado.",
 "G9":"Ningún satélite podría dar una vuelta: las órbitas están calculadas para una masa que atrae hacia su centro.",
 "G10":"El secreto no es la forma: es que en una esfera, abajo es igual para todos. Y eso un disco no puede copiarlo.",
 "G11":"Sígueme para más experimentos que ponen a prueba la física de lo cotidiano.",
}

def caption_groups(text):
    words = text.split()
    groups, i = [], 0
    while i < len(words):
        n = 3 if len(words) - i >= 3 else len(words) - i
        groups.append(" ".join(words[i:i + n]).upper()); i += n
    return groups

shots, t = [], 0.0
for sid, clip, lead, tail, off, clen in SHOTS:
    dl = D[clip] - off
    spk = clen if clen else dl
    d = round(lead + spk + tail, 4)
    groups = caption_groups(NARR[sid])
    cap, step = [], spk / len(groups)
    for i, g in enumerate(groups):
        cap.append({"t0": round(t + lead + i * step, 3), "t1": round(t + lead + (i + 1) * step + 0.3, 3), "text": g})
    shots.append({"id": sid, "clip": clip, "clipOffset": off, "clipLen": spk, "lead": lead, "tail": tail,
                  "start": round(t, 3), "end": round(t + d, 3), "dur": d,
                  "speechStart": round(t + lead, 3), "speechEnd": round(t + lead + spk, 3),
                  "captions": cap, "narration": NARR[sid]})
    t += d

TOTAL = round(t, 3)
S = {s["id"]: s for s in shots}
hit1 = round(S["G5"]["start"] + 0.40 + 5.30, 3)          # agarre del borde
punch2 = round(S["G7"]["start"] + 0.30 + 4.55, 3)        # «casi no cambia»
switch8 = round(S["G8"]["start"] + 0.30 + 4.40, 3)       # esfera→disco
sfx = [
  {"sfx":"whoosh","at":S["G2"]["start"]+0.05,"vol":0.4},
  {"sfx":"pulse","at":S["G3"]["start"]+0.85,"vol":0.55},
  {"sfx":"whoosh","at":S["G4"]["start"]+0.05,"vol":0.4},
  {"sfx":"riser","at":round(hit1-3.0,3),"vol":0.5},
  {"sfx":"pulse","at":round(hit1+0.05,3),"vol":0.9},
  {"sfx":"ding","at":S["G6"]["start"]+0.30,"vol":0.45},
  {"sfx":"tick","at":S["G6"]["start"]+1.1,"vol":0.4},
  {"sfx":"tick","at":S["G6"]["start"]+1.9,"vol":0.4},
  {"sfx":"tick","at":S["G6"]["start"]+2.7,"vol":0.4},
  {"sfx":"tick","at":S["G6"]["start"]+3.5,"vol":0.4},
  {"sfx":"tick","at":S["G7"]["start"]+0.9,"vol":0.4},
  {"sfx":"tick","at":S["G7"]["start"]+2.0,"vol":0.4},
  {"sfx":"tick","at":S["G7"]["start"]+3.1,"vol":0.4},
  {"sfx":"whoosh","at":round(punch2,3),"vol":0.5},
  {"sfx":"pulse","at":round(punch2+0.03,3),"vol":0.75},
  {"sfx":"whoosh","at":round(switch8,3),"vol":0.45},
  {"sfx":"whoosh","at":S["G9"]["start"]+0.05,"vol":0.4},
  {"sfx":"whoosh","at":S["G9"]["start"]+3.6,"vol":0.4},
  {"sfx":"ding","at":S["G10"]["start"]+0.40,"vol":0.5},
  {"sfx":"pulse","at":S["G11"]["start"]+0.30,"vol":0.4},
]
for i in range(6):
    sfx.append({"sfx":"tick","at":round(S["G5"]["start"]+0.5+i*0.62,3),"vol":0.32})
sfx.sort(key=lambda e: e["at"])

tl = {"version":1,"fps":30,"width":1080,"height":1920,"total":TOTAL,
 "speed_note":"VO natural ~157wpm con atempo 1.07; referencia 84s narración pausada",
 "vo_source":"Arena TTS voice-00 es-MX, silencios recortados, RMS -18dBFS",
 "shots":shots,
 "events":{"hit_P1":hit1,"punch_P2":punch2,"switch_G8":switch8},
 "sfx":sfx,
 "audio":{"bgm":{"file":"assets/audio/bgm_space.wav","vol":0.34,"fade_out":1.5},
          "vo_dir":"assets/audio/vo","final":"-16 LUFS aprox"}}
os.makedirs(os.path.join(ROOT,"build"),exist_ok=True)
json.dump(tl, open(os.path.join(ROOT,"build/timeline.json"),"w"), ensure_ascii=False, indent=1)
for s in shots: print(f"{s['id']}  {s['start']:7.3f} → {s['end']:7.3f} ({s['dur']:.2f}s)")
print("TOTAL", TOTAL, "| hit_P1", hit1, "| punch_P2", punch2, "| switch_G8", switch8)
