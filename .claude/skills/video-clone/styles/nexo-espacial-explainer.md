---
name: nexo-espacial-explainer
engine: hyperframes
medium: 2d-vector
priority: 58
---
# Explainer espacial oscuro estilo «Nexo Espacial» (añadido tras clonar la referencia 3Vytq0FZC7I)

## 辨識特徵
- 畫面：espacio profundo casi negro con campo de estrellas y nebulosas tenues; vectores luminosos con glow; planetas simples con contorno atmosférico; personas/astronautas pequeños frente a la escala cósmica.
- 剪接：una toma por frase del experimento mental (6–9 s), push-ins lentos, wipes verticales para contrastar dos mundos; ritmo contemplativo (~167 wpm), cortes al punto de la frase.
- 聲音：narración masculina pausada y grave; BGM ambient (pads, sin percusión fuerte); riser hacia el clímax corporal; pulse/ding en los datos.
- 文字：títulos con glow; chips-cápsula para conceptos; gráfica comparativa como tarjeta; subtítulo cinético permanente.

## 製作預設
- 9:16, 80–90 s, ~11 tomas; estructura: hook anti-cliché → concepto base → contraste diagramático → consecuencia 1 (CLÍMAX corporal) → dato con acumulador → gráfica-golpe → consecuencias 2-3 → cierre que reencuadra el título → CTA.
- Paleta: #0B1026/#141B3D fondo, cian #4FD8EB datos, ámbar #FFB03A advertencia, rojo #E23E2B peligro.
- 高潮：poner al espectador en el cuerpo del protagonista (caminar/colgarse); el dato entra con zoom-punch.

## 已知的坑
- Los astronautas girados con `rot = ángulo de gravedad + π/2` acaban «acostados»: para caminar sobre un plano lateral, usar inclinación (lean 0.14→0.65) y reservar la rotación completa solo para el clímax colgado.
- Los labels dibujados dentro del mundo rotado salen del lienzo: escribir los textos tras `ctx.restore()`.
- glow() con radial gradient cada frame es caro: limitar a 3-4 glows por frame.
- captions en y=1700 chocan con elementos en y>1600: reservar la franja.
