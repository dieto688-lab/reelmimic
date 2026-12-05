#!/usr/bin/env python3
"""Timeline for projects/datos-imposibles-mentes — «Datos imposibles»: 10 mentes brillantes.
Clips with two shots (S9/S8, S6/S5, S4/S3) split by word-count fraction."""
import json, os, wave

ROOT = "/home/user/reelmimic/projects/datos-imposibles-mentes"
VO = os.path.join(ROOT, "assets/audio/vo")

def dur(name, default=None):
    p = os.path.join(VO, name + ".wav")
    if not os.path.exists(p):
        return default
    w = wave.open(p); d = w.getnframes() / w.getframerate(); w.close(); return round(d, 4)

# clip -> (total words in clip, words before the split)
SPLITW = {"s9s8": (20, 10), "s6s5": (27, 13), "s4s3": (17, 6)}
S1B_DEFAULT = 5.20

def clip_durs():
    out = {}
    for k in ["h","s10","s9s8","deb","s7","s6s5","s4s3","s2","s1a"]:
        out[k] = dur(k)
    out["s1b"] = dur("s1b", S1B_DEFAULT)
    return out

D = clip_durs()

NARR = {
 "H":"Diez mentes brillantes… y al número uno le robaron el cerebro.",
 "S10":"Diez: Marie Curie: Nobel en dos ciencias, y cuadernos radiactivos en cajas de plomo.",
 "S9":"Nueve: Tesla, la corriente alterna que llega a tu casa.",
 "S8":"Ocho: Da Vinci, máquinas voladoras cuatrocientos años antes del avión.",
 "DEB":"¿Tu número uno? Falta lo mejor.",
 "S7":"Siete: Arquímedes gritó ¡Eureka! cuando el agua de la bañera le enseñó a medir la corona del rey.",
 "S6":"Seis: Ada Lovelace, el primer programa, cien años antes de las computadoras.",
 "S5":"Cinco: Galileo: por decir que la Tierra gira alrededor del Sol, lo llevaron a juicio.",
 "S4":"Cuatro: Aristóteles, maestro de Alejandro Magno.",
 "S3":"Tres: Newton, encerrado por una epidemia, conquistó la gravedad.",
 "S2":"Dos: Ramanujan: las fórmulas le llegaban en sueños. Murió a los treinta y dos, dejando miles de resultados.",
 "S1A":"Pero espera: el uno es Einstein: el tiempo pasa más lento si te mueves rápido, y tu GPS lo corrige a diario.",
 "S1B":"Y lo más loco: le robaron el cerebro después de morir. Un científico lo guardó en frascos durante décadas, sin permiso.",
}

# (id, clip, lead, tail, part)  — part: 'full' | 1 = first part of split clip | 2 = second part
SHOTS = [
    ("H","h",0.40,0.25,'full'),
    ("S10","s10",0.28,0.22,'full'),
    ("S9","s9s8",0.28,0.16,1),
    ("S8","s9s8",0.26,0.22,2),
    ("DEB","deb",0.20,0.35,'full'),
    ("S7","s7",0.28,0.20,'full'),
    ("S6","s6s5",0.28,0.16,1),
    ("S5","s6s5",0.26,0.22,2),
    ("S4","s4s3",0.28,0.16,1),
    ("S3","s4s3",0.26,0.20,2),
    ("S2","s2",0.28,0.22,'full'),
    ("S1A","s1a",0.32,0.22,'full'),
    ("S1B","s1b",0.32,2.20,'full'),   # tail = loop shot (renderer switches inside)
]

def caption_groups(text):
    words = text.split()
    groups, i = [], 0
    while i < len(words):
        n = 3 if len(words) - i >= 3 else len(words) - i
        groups.append(words[i:i + n]); i += n
    return groups

def shot_speech(sid, clip, off, d_clip):
    if off is None:  # second part of a split clip
        tot, before = SPLITW[clip]
        frac = before / tot
        return d_clip * (1 - frac), d_clip * frac
    return d_clip, 0.0

shots, t = [], 0.0
for sid, clip, lead, tail, part in SHOTS:
    d_clip = D[clip]
    if part == 'full':
        use_off = 0.0
        spk = d_clip
    elif part == 1:
        tot, before = SPLITW[clip]
        frac = before / tot
        use_off = 0.0
        spk = round(d_clip * frac, 3)
    else:
        tot, before = SPLITW[clip]
        frac = before / tot
        use_off = round(d_clip * frac, 3)
        spk = round(d_clip - use_off, 3)
    d = round(lead + spk + tail, 4)
    groups = caption_groups(NARR[sid])
    cap = []
    step = spk / len(groups)
    for gi, gwords in enumerate(groups):
        g0 = t + lead + gi * step
        g1 = g0 + step + 0.3
        wsum = sum(len(w) + 1 for w in gwords)
        wlist, acc = [], 0.0
        for w in gwords:
            f = (len(w) + 1) / wsum
            w0 = g0 + acc * step
            w1 = g0 + (acc + f) * step
            wlist.append({"w": w.upper(), "t0": round(w0, 3), "t1": round(w1, 3)})
            acc += f
        cap.append({"t0": round(g0, 3), "t1": round(g1, 3), "text": " ".join(gwords).upper(), "words": wlist})
    shots.append({"id": sid, "clip": clip, "clipOffset": use_off, "clipLen": spk, "lead": lead, "tail": tail,
                  "start": round(t, 3), "end": round(t + d, 3), "dur": d,
                  "speechStart": round(t + lead, 3), "speechEnd": round(t + lead + spk, 3),
                  "captions": cap, "narration": NARR[sid]})
    t += d

TOTAL = round(t, 3)
S = {s["id"]: s for s in shots}
stampH = round(S["H"]["start"] + S["H"]["dur"] * 0.30, 3)
eureka = round(S["S7"]["start"] + 0.28 + 2.10, 3)
juicio = round(S["S5"]["start"] + 0.26 + 4.20, 3)
espera = round(S["S1A"]["start"] + 0.10, 3)
loco = round(S["S1B"]["start"] + 0.10, 3)
cerebro = round(S["S1B"]["speechEnd"] - 0.60, 3)
loopU = round(S["S1B"]["end"] - 2.10, 3)
sfx = [
  {"sfx":"whoosh","at":S["H"]["start"]+0.02,"vol":0.40},
  {"sfx":"pop","at":S["H"]["start"]+0.40,"vol":0.50},
  {"sfx":"sello","at":stampH,"vol":0.95},
  {"sfx":"whoosh","at":S["S10"]["start"]+0.02,"vol":0.40},
  {"sfx":"tick","at":S["S10"]["start"]+0.30,"vol":0.32},
  {"sfx":"tick","at":S["S10"]["start"]+0.50,"vol":0.32},
  {"sfx":"sparkle","at":S["S10"]["start"]+3.0,"vol":0.40},
  {"sfx":"whoosh","at":S["S9"]["start"]+0.02,"vol":0.40},
  {"sfx":"pop","at":S["S9"]["start"]+0.30,"vol":0.50},
  {"sfx":"whoosh","at":S["S8"]["start"]+0.02,"vol":0.40},
  {"sfx":"pop","at":S["S8"]["start"]+0.28,"vol":0.50},
  {"sfx":"sparkle","at":S["S8"]["start"]+3.6,"vol":0.40},
  {"sfx":"whoosh","at":S["DEB"]["start"]+0.02,"vol":0.40},
  {"sfx":"pop","at":S["DEB"]["start"]+0.55,"vol":0.50},
  {"sfx":"pop","at":S["DEB"]["start"]+0.80,"vol":0.50},
  {"sfx":"pop","at":S["DEB"]["start"]+1.05,"vol":0.50},
  {"sfx":"bubble","at":S["DEB"]["start"]+1.60,"vol":0.40},
  {"sfx":"whoosh","at":S["S7"]["start"]+0.02,"vol":0.40},
  {"sfx":"splash","at":S["S7"]["start"]+1.0,"vol":0.45},
  {"sfx":"sello","at":eureka,"vol":0.95},
  {"sfx":"whoosh","at":S["S6"]["start"]+0.02,"vol":0.40},
  {"sfx":"tick2","at":S["S6"]["start"]+0.35,"vol":0.30},
  {"sfx":"sparkle","at":S["S6"]["start"]+3.2,"vol":0.40},
  {"sfx":"whoosh","at":S["S5"]["start"]+0.02,"vol":0.40},
  {"sfx":"hit","at":juicio,"vol":0.85},
  {"sfx":"alarm","at":round(juicio+0.25,3),"vol":0.45},
  {"sfx":"whoosh","at":S["S4"]["start"]+0.02,"vol":0.40},
  {"sfx":"whoosh","at":S["S3"]["start"]+0.02,"vol":0.40},
  {"sfx":"hit","at":round(S["S3"]["start"]+0.26+3.30,3),"vol":0.60},
  {"sfx":"boing","at":round(S["S3"]["start"]+0.26+3.45,3),"vol":0.55},
  {"sfx":"sparkle","at":S["S2"]["start"]+2.6,"vol":0.40},
  {"sfx":"ding","at":S["S2"]["start"]+4.9,"vol":0.45},
  {"sfx":"riser","at":round(espera-2.0,3),"vol":0.42,"dur":1.95},
  {"sfx":"pop","at":espera,"vol":0.65},
  {"sfx":"whoosh","at":S["S1A"]["start"]+0.02,"vol":0.40},
  {"sfx":"ding","at":S["S1A"]["start"]+0.50,"vol":0.45},
  {"sfx":"tick2","at":S["S1A"]["start"]+3.2,"vol":0.30},
  {"sfx":"tick2","at":S["S1A"]["start"]+3.43,"vol":0.30},
  {"sfx":"tick2","at":S["S1A"]["start"]+3.66,"vol":0.30},
  {"sfx":"pop","at":loco,"vol":0.65},
  {"sfx":"whoosh","at":S["S1B"]["start"]+0.02,"vol":0.40},
  {"sfx":"sello","at":cerebro,"vol":0.95},
  {"sfx":"riser2","at":round(loopU-1.9,3),"vol":0.45,"dur":1.85},
  {"sfx":"pop","at":round(TOTAL-0.35,3),"vol":0.60},
]
sfx.sort(key=lambda e: e["at"])

tl = {"version":2,"fps":30,"width":1080,"height":1920,"total":TOTAL,
 "series":"Datos imposibles",
 "vo_source":"Arena TTS voice-00 es-MX, silencios recortados, RMS -18dBFS, atempo 1.12",
 "shots":shots,
 "events":{"stamp_H":stampH,"eureka":eureka,"juicio":juicio,"espera":espera,"loco":loco,"cerebro":cerebro,"loop":loopU},
 "sfx":sfx,
 "audio":{"bgm":{"file":"assets/audio/bgm_bright.wav","vol":0.50,"fade_out":1.2},
          "vo_dir":"assets/audio/vo","final":"-14 LUFS"}}
os.makedirs(os.path.join(ROOT,"build"),exist_ok=True)
json.dump(tl, open(os.path.join(ROOT,"build/timeline.json"),"w"), ensure_ascii=False, indent=1)
for s in shots: print(f"{s['id']:4s} {s['start']:7.3f} → {s['end']:7.3f} ({s['dur']:.2f}s)  clip={s['clip']} off={s['clipOffset']}")
print("TOTAL", TOTAL, "| stamp_H", stampH, "| eureka", eureka, "| juicio", juicio, "| cerebro", cerebro, "| loop", loopU)
