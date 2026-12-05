# Motor HyperFrames en el sandbox — cómo funciona y límites

El sandbox no puede descargar el zip de 375 MB del usuario desde Drive (límite del
conector: 100 MiB; sin salida directa a hosts de Google). Solución: **reconstruir el
motor desde npm**, que sí es alcanzable. Verificado el 2026-12-05 con render real.

## Qué instala `setup_motor.sh`

| Pieza | Fuente | Nota |
|---|---|---|
| CLI `hyperframes` 0.10.15 | npm `hyperframes` | render, check, init, browser, doctor… |
| Chromium 158 binario | npm `@sparticuz/chromium` (bin/chromium.br, brotli 75 MB → 227 MB) | se extrae a `/tmp/chromium` |
| libnspr4/libnss3 etc. | mismo paquete (`al2023.tar.br`) → `/tmp/al2023/lib` | imprescindible: el binario no arranca sin NSS |
| fuentes básicas | mismo paquete (`fonts.tar.br`) → `/tmp/fonts` | Open Sans; para la serie usar TTF del kit |
| ffmpeg | pip `imageio-ffmpeg` → symlink `/home/user/bin/ffmpeg` | mismo usado por el pipeline propio |
| ffprobe | npm `ffprobe-static` (tarball, solo bin linux) → `/home/user/bin/ffprobe` | imageio-ffmpeg no lo trae; HyperFrames lo exige |
| @napi-rs/canvas, gsap | npm | pipeline propio (frames RGBA) y animación vendida local |

## Variables de entorno obligatorias

```bash
export HYPERFRAMES_BROWSER_PATH=/tmp/chromium   # el CLI reporta "Chrome env: /tmp/chromium"
export LD_LIBRARY_PATH=/tmp/al2023/lib          # NSS para el binario
export PATH=/home/user/bin:$PATH                # ffmpeg + ffprobe
```

## Límites descubiertos

- **CDN bloqueadas** (jsdelivr, unpkg, etc.): los templates de `init` cargan GSAP por
  CDN → sustituir por `assets/gsap.min.js` local (npm `gsap`, copiar `dist/gsap.min.js`).
  Lo mismo para cualquier fuente/script externo dentro de las composiciones.
- **El subcomando CLI `--dump-dom` / capturas sueltas se cuelgan** (~40 s sin CPU) en
  este sandbox: el zygote de Chrome no funciona aquí. Puppeteer-core con los flags
  `--no-sandbox --no-zygote --disable-gpu --disable-dev-shm-usage` funciona perfecto
  (0,1 s por página) y **el pipeline de render de HyperFrames tampoco usa zygote**
  (arranca el navegador vía CDP con sus propios flags) → `render` sí funciona (8 s
  para 60 frames portrait). No usar `hyperframes capture` ni `--dump-dom` directamente.
- Chrome tarda ~10-25 s en arrancar la primera vez; los renders reusan el proceso.
- `/tmp` se pierde en cada reset del sandbox → rerun de `setup_motor.sh` (~2 min).
- `projects/` no va a git (regla del repo); los entregables grandes van a Drive.

## Proyecto de prueba

`projects/test-motor/` — retrato 1080×1920@30, paleta de la serie, animación GSAP de
entrada; `renders/test_motor.mp4` es la prueba de render (H.264, 60 frames, 8 s de
render). Recrear con:
`npx hyperframes init test-motor --example blank --resolution portrait --non-interactive --skip-transcribe`
