---
name: tefuistedepaso-explainer
engine: hyperframes
medium: 2d-vector
priority: 62
---
# Explainer educativo vertical estilo «Te Fuiste de Paso» (añadido tras clonar la referencia CrAPtLNKeRE)

## 辨識特徵
- 畫面：ilustración vectorial plana con contorno grueso (tinta marina ~8 px), fondos crema cálido, vehículos con cara (ojo-faro), sombras duras sin degradado; escenas de calle 3/4 y cruces cenitales.
- 剪接：una toma por frase del guion (5–8 s), cortes duros al punto narrativo; casi ninguna toma muerta (push-in, deriva o split); 10–12 tomas por minuto de explicación.
- 聲音：narración masculina rápida y cercana (~250 wpm) + BGM ligera + SFX puntuales (sirena, ticks, stamp); la consequence (clímax) corta la música/sirena en seco.
- 文字：subtítulo cinético permanente (banda inferior, blanco con contorno); cifras como tarjetas-golpe («1 de cada 4», «7 de cada 10») con zoom-punch y acumulador visual (parrilla de 10 iconos); badges numerados para listas; ✗/✓ para contrastar lo que no/sí funciona.

## 製作預設
- 9:16, 58 s, ~11 tomas; VO siempre presente; paleta: crema #F6EBDD, tinta #212842, rojo #E23E2B, ámbar #FFB03A, un color propio para el coche protagonista.
- Estructura canónica: hook con la regla rota → conflicto de dos verdades → consecuencia visual (clímax, paleta se enfría + shake) → «esto es lo que sí funciona» → lista numerada (2–3 reglas con demostración) → cifra-golpe fuerte → advertencia legal → cierre eco de la escena inicial ya corregida + pregunta al comentario.
- 高潮：el clímax negativo (colisión/atoramiento) se muestra, no se narra; el dato fuerte entra como golpe tipográfico.

## 已知的坑
- La referencia original habla a ~250 wpm; un TTS estándar sale a ~150 wpm → acelerar la VO (atempo ≈1,45) o la sincronía guion-pantalla se rompe.
- Los glifos de «cruce» (+) en rojo se leen como cruz médica: acompañarlos siempre de contexto textual («…EN UN CRUCE») o usar mini-cruces viales con líneas discontinuas.
- Textos pequeños bajo y=1600 chocan con la banda de subtítulos: reservar la franja 1620–1780 para el subtítulo.
- Los pop() con eback a media escala dejan alpha intermedio: dibujar la tarjeta ya a escala 1 y animar alpha/posición, no el scale del card entero.
