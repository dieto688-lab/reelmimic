#!/usr/bin/env python3
"""Timeline for projects/datos-imposibles-gravedad — «Datos imposibles» bright-cartoon restyle
of the gravedad-plana guion (exact narration, G11 CTA dropped per master prompt).
Word-level caption timing for the word-by-word subtitle engine."""
import json, os, wave

ROOT = "/home/user/reelmimic/projects/datos-imposibles-gravedad"
VO = os.path.join(ROOT, "assets/audio/vo")

def dur(name):
    w = wave.open(os.path.join(VO, name + ".wav"))
    d = w.getnframes() / w.getframerate(); w.close(); return round(d, 4)

D = {k: dur(k) for k in ["g1","g2","g3","g4","g5","g6","g7","g8","g9","g10"]}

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
    ("G10","g10",0.35,3.00,0,None),   # closing narration + clean-loop tail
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
}

def caption_groups(text):
    words = text.split()
    groups, i = [], 0
    while i < len(words):
        n = 3 if len(words) - i >= 3 else len(words) - i
        groups.append(words[i:i + n]); i += n
    return groups

shots, t = [], 0.0
for sid, clip, lead, tail, off, clen in SHOTS:
    dl = D[clip] - off
    spk = clen if clen else dl
    d = round(lead + spk + tail, 4)
    groups = caption_groups(NARR[sid])
    cap = []
    step = spk / len(groups)
    for gi, gwords in enumerate(groups):
        g0 = t + lead + gi * step
        g1 = g0 + step + 0.3
        # word-level timing inside the group, proportional to word length (incl. punctuation)
        wsum = sum(len(w) + 1 for w in gwords)
        wlist, acc = [], 0.0
        for w in gwords:
            f = (len(w) + 1) / wsum
            w0 = g0 + acc * step
            w1 = g0 + (acc + f) * step
            wlist.append({"w": w.upper(), "t0": round(w0, 3), "t1": round(w1, 3)})
            acc += f
        cap.append({"t0": round(g0, 3), "t1": round(g1, 3), "text": " ".join(gwords).upper(), "words": wlist})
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
esc9 = round(S["G9"]["start"] + 0.30 + 3.60, 3)          # ✗ se escapa
loopR = round(TOTAL - 2.30, 3)                           # anticipación del bucle
sfx = [
  {"sfx":"pop","at":S["G1"]["start"]+0.35,"vol":0.55},
  {"sfx":"sello","at":S["G1"]["start"]+1.25,"vol":0.95},
  {"sfx":"boing","at":S["G1"]["start"]+2.30,"vol":0.45},
  {"sfx":"sparkle","at":S["G1"]["start"]+3.10,"vol":0.40},
  {"sfx":"whoosh","at":S["G2"]["start"]+0.03,"vol":0.40},
  {"sfx":"tick","at":S["G2"]["start"]+1.60,"vol":0.30},
  {"sfx":"tick","at":S["G2"]["start"]+2.10,"vol":0.30},
  {"sfx":"tick","at":S["G2"]["start"]+2.60,"vol":0.30},
  {"sfx":"ding","at":S["G2"]["start"]+4.75,"vol":0.45},
  {"sfx":"whoosh","at":S["G3"]["start"]+0.03,"vol":0.40},
  {"sfx":"pop","at":S["G3"]["start"]+0.90,"vol":0.50},
  {"sfx":"pop","at":S["G3"]["start"]+2.10,"vol":0.55},
  {"sfx":"pop","at":S["G3"]["start"]+2.35,"vol":0.55},
  {"sfx":"pop","at":S["G3"]["start"]+2.60,"vol":0.55},
  {"sfx":"bubble","at":S["G3"]["start"]+3.20,"vol":0.40},
  {"sfx":"bubble","at":S["G3"]["start"]+3.95,"vol":0.40},
  {"sfx":"whoosh","at":S["G4"]["start"]+0.03,"vol":0.40},
  {"sfx":"tick","at":S["G4"]["start"]+0.90,"vol":0.28},
  {"sfx":"tick","at":S["G4"]["start"]+1.50,"vol":0.28},
  {"sfx":"tick","at":S["G4"]["start"]+2.10,"vol":0.28},
  {"sfx":"tick","at":S["G4"]["start"]+2.70,"vol":0.28},
  {"sfx":"ding","at":S["G4"]["start"]+3.40,"vol":0.40},
  {"sfx":"riser","at":round(hit1-3.0,3),"vol":0.50,"dur":2.95},
  {"sfx":"hit","at":hit1,"vol":0.95},
  {"sfx":"boing","at":round(hit1+0.55,3),"vol":0.50},
  {"sfx":"whoosh","at":S["G6"]["start"]+0.03,"vol":0.40},
  {"sfx":"ding","at":S["G6"]["start"]+0.30,"vol":0.45},
  {"sfx":"tick2","at":S["G6"]["start"]+1.20,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+1.43,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+1.66,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+1.89,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+2.12,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+2.35,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+2.58,"vol":0.30},
  {"sfx":"tick2","at":S["G6"]["start"]+2.81,"vol":0.30},
  {"sfx":"ding2","at":S["G6"]["start"]+4.50,"vol":0.50},
  {"sfx":"whoosh","at":S["G7"]["start"]+0.03,"vol":0.40},
  {"sfx":"tick","at":S["G7"]["start"]+0.90,"vol":0.28},
  {"sfx":"tick","at":S["G7"]["start"]+1.50,"vol":0.28},
  {"sfx":"tick","at":S["G7"]["start"]+2.10,"vol":0.28},
  {"sfx":"whoosh","at":punch2,"vol":0.45},
  {"sfx":"hit","at":round(punch2+0.03,3),"vol":0.80},
  {"sfx":"alarm","at":S["G7"]["start"]+0.30+6.50,"vol":0.50},
  {"sfx":"whoosh","at":S["G8"]["start"]+0.03,"vol":0.35},
  {"sfx":"whoosh","at":switch8,"vol":0.50},
  {"sfx":"pop","at":round(switch8+0.15,3),"vol":0.45},
  {"sfx":"whoosh","at":S["G9"]["start"]+0.03,"vol":0.40},
  {"sfx":"sparkle","at":S["G9"]["start"]+1.20,"vol":0.40},
  {"sfx":"hit","at":esc9,"vol":0.70},
  {"sfx":"boing","at":round(esc9+0.45,3),"vol":0.45},
  {"sfx":"whoosh","at":S["G10"]["start"]+0.03,"vol":0.40},
  {"sfx":"ding","at":S["G10"]["start"]+0.40,"vol":0.50},
  {"sfx":"riser2","at":loopR,"vol":0.45,"dur":1.9},
  {"sfx":"pop","at":round(TOTAL-0.30,3),"vol":0.60},
]
for i in range(6):
    sfx.append({"sfx":"tick","at":round(S["G5"]["start"]+0.5+i*0.62,3),"vol":0.30})
sfx.sort(key=lambda e: e["at"])

tl = {"version":3,"fps":30,"width":1080,"height":1920,"total":TOTAL,
 "series":"Datos imposibles",
 "vo_source":"Arena TTS voice-00 es-MX, silencios recortados, RMS -18dBFS, atempo 1.07",
 "shots":shots,
 "events":{"hit_P1":hit1,"punch_P2":punch2,"switch_G8":switch8,"escape_G9":esc9,"loop_rise":loopR},
 "sfx":sfx,
 "audio":{"bgm":{"file":"assets/audio/bgm_bright.wav","vol":0.30,"fade_out":1.2},
          "vo_dir":"assets/audio/vo","final":"-14 LUFS"}}
os.makedirs(os.path.join(ROOT,"build"),exist_ok=True)
json.dump(tl, open(os.path.join(ROOT,"build/timeline.json"),"w"), ensure_ascii=False, indent=1)
for s in shots: print(f"{s['id']}  {s['start']:7.3f} → {s['end']:7.3f} ({s['dur']:.2f}s)")
print("TOTAL", TOTAL, "| hit_P1", hit1, "| punch_P2", punch2, "| switch_G8", switch8, "| escape_G9", esc9)
