#!/usr/bin/env python3
"""Builds build/timeline.json: audio-driven shot timeline + captions + sfx events (plan v2)."""
import json, os, wave

ROOT = "/home/user/reelmimic/projects/ambulancia-rojo"
VO = os.path.join(ROOT, "assets/audio/vo")
SPD_NOTE = "atempo 1.45 aplicado a VO (154→223 wpm) para igualar el ritmo del original (~250 wpm)"

def dur(name):
    w = wave.open(os.path.join(VO, name + ".wav"))
    d = w.getnframes() / w.getframerate(); w.close(); return round(d, 4)

D = {k: dur(k) for k in ["s1","s2","s3","s4","s5s6","s7","s8","s9","s10","s11"]}

# shot: (clip, lead, tail, clip_offset, clip_len(None=all))
SHOTS = [
    ("C1","s1",0.45,0.35,0,None),
    ("C2","s2",0.30,0.30,0,None),
    ("C3","s3",0.30,0.30,0,None),
    ("C4","s4",0.40,0.55,0,None),
    ("C5","s5s6",0.30,0.30,0,1.79),
    ("C6","s5s6",0.0,0.35,1.79,None),
    ("C7","s7",0.30,0.35,0,None),
    ("C8","s8",0.30,0.35,0,None),
    ("C9","s9",0.35,0.55,0,None),
    ("C10","s10",0.30,0.35,0,None),
    ("C11","s11",0.35,0.90,0,None),
]
NARR = {
 "C1":"Si una ambulancia viene detrás de ti y estás en rojo, lo peor que puedes hacer es pasarte el semáforo.",
 "C2":"Tu instinto te dice que avances, que le abras paso como sea, pero el de la otra calle tiene verde y puede seguir de largo.",
 "C3":"Con los vidrios arriba puede que ni oiga la sirena, y aunque la oiga, solo uno de cada cuatro acierta de qué lado viene.",
 "C4":"Si chocan, el cruce se tapa y la ambulancia se queda atorada detrás de ustedes.",
 "C5":"Esto es lo que sí funciona.",
 "C6":"Primero, no cruces la línea de alto. Ella sí puede pasarse el rojo, tú no.",
 "C7":"Segundo, si tienes espacio a la derecha, oríllate despacio sin subirte a la banqueta.",
 "C8":"Tercero, no frenes de golpe. La ambulancia necesita saber qué vas a hacer, y si no tienes a dónde moverte, quédate quieto. Eso también es abrirle paso.",
 "C9":"En Japón revisaron diez años de choques de ambulancias en emergencia. Siete de cada diez fueron en un cruce.",
 "C10":"Pasarte el rojo te cuesta multa y puntos en la licencia, aunque haya sido por ayudar.",
 "C11":"Por eso, aunque sientas que estorbas, acuérdate.",
}

def caption_groups(text):
    words = text.split()
    groups, i = [], 0
    while i < len(words):
        n = 3 if len(words)-i >= 3 else len(words)-i
        if len(words)-i == 4: n = 2 if False else 4
        groups.append(" ".join(words[i:i+n]).upper()); i += n
    return groups

shots, t = [], 0.0
for sid, clip, lead, tail, off, clen in SHOTS:
    dl = D[clip] - off
    spk = clen if clen else dl
    d = round(lead + spk + tail, 4)
    groups = caption_groups(NARR[sid])
    cap = []
    g0 = lead
    step = spk/len(groups)
    for i,g in enumerate(groups):
        cap.append({"t0": round(t+g0+i*step,3), "t1": round(t+g0+(i+1)*step+0.25,3), "text": g})
    shots.append({"id":sid,"clip":clip,"clipOffset":off,"clipLen":spk,"lead":lead,"tail":tail,
                  "start":round(t,3),"end":round(t+d,3),"dur":d,
                  "speechStart":round(t+lead,3),"speechEnd":round(t+lead+spk,3),
                  "captions":cap,"narration":NARR[sid]})
    t += d

TOTAL = round(t,3)
S = {s["id"]: s["start"] for s in shots}
C4, C9, C10, C11 = S["C4"], S["C9"], S["C10"], S["C11"]
hit1 = round(C4+0.55, 3)          # impacto sobre "chocan"
punch9 = round(C9+3.45, 3)        # zoom-punch de la cifra
hit2 = round(C9+3.57, 3)          # 7/10 en rojo
sfx = [
  {"sfx":"siren","at":1.0,"dur":7.0,"vol":0.26},
  {"sfx":"siren","at":8.0,"dur":6.9,"vol":0.20,"fade_out":0.05,"cut_at":round(hit1-0.05,3)},
  {"sfx":"impact","at":hit1,"vol":0.95},
  {"sfx":"whoosh","at":S["C2"]+0.05,"vol":0.55},
  {"sfx":"whoosh","at":S["C3"]+0.05,"vol":0.45},
  {"sfx":"tick","at":S["C5"]+0.25,"vol":0.55},
  {"sfx":"tick","at":S["C6"]+0.25,"vol":0.6},
  {"sfx":"siren","at":S["C6"]+2.6,"dur":1.4,"vol":0.11},
  {"sfx":"tick","at":S["C7"]+0.25,"vol":0.6},
  {"sfx":"tick","at":S["C8"]+0.25,"vol":0.6},
  {"sfx":"brake","at":S["C8"]+1.35,"vol":0.5},
  {"sfx":"siren","at":S["C8"]+3.0,"dur":2.4,"vol":0.10},
  {"sfx":"tick","at":S["C9"]+0.30,"vol":0.5},
  {"sfx":"impact_soft","at":punch9,"vol":0.5},
  {"sfx":"whoosh","at":punch9,"vol":0.4},
  {"sfx":"tick","at":S["C10"]+0.30,"vol":0.5},
  {"sfx":"stamp","at":S["C10"]+2.30,"vol":0.8},
  {"sfx":"whoosh","at":C11+0.05,"vol":0.4},
  {"sfx":"siren","at":C11+0.45,"dur":2.3,"vol":0.17,"fade_out":1.0},
]
# grid ticks C9 (10) + punch ticks C3 (3)
for i in range(10):
    sfx.append({"sfx":"tick","at":round(C9+1.0+i*0.23,3),"vol":0.42})
for i in range(3):
    sfx.append({"sfx":"tick","at":round(S["C3"]+3.15+i*0.3,3),"vol":0.45})
sfx.sort(key=lambda e:e["at"])

tl = {"version":2,"fps":30,"width":1080,"height":1920,"total":TOTAL,
 "speed_note":SPD_NOTE,"vo_source":"Arena TTS voice-00 es-MX, silencios recortados, RMS -18dBFS",
 "shots":shots,
 "events":{"hit_P1":hit1,"punch_P2":punch9,"hit_P2":hit2,"shake_P1_end":round(hit1+0.55,3)},
 "sfx":sfx,
 "audio":{"bgm":{"file":"assets/audio/bgm.wav","vol":0.30,"fade_out":1.2},
          "vo_dir":"assets/audio/vo","final":"-14 LUFS (loudnorm)"}}
os.makedirs(os.path.join(ROOT,"build"),exist_ok=True)
json.dump(tl, open(os.path.join(ROOT,"build/timeline.json"),"w"), ensure_ascii=False, indent=1)
for s in shots: print(f"{s['id']}  {s['start']:7.3f} → {s['end']:7.3f}  ({s['dur']:.2f}s)  [{s['clip']} off={s['clipOffset']}]")
print("TOTAL", TOTAL, "| hit_P1", hit1, "| punch_P2", punch9)
