#!/usr/bin/env bash
# Reconstruye el motor HyperFrames + Chromium en el sandbox, todo desde npm (sin Drive).
# Uso: bash tools/setup_motor.sh
# Tras correrlo, para cualquier comando hyperframes:
#   export HYPERFRAMES_BROWSER_PATH=/tmp/chromium
#   export LD_LIBRARY_PATH=/tmp/al2023/lib
#   export PATH=/home/user/bin:$PATH
set -e
cd "$(dirname "$0")"

export NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/e2b-ca.crt

echo "[1/5] paquetes npm (hyperframes CLI, chromium de serverless, canvas, puppeteer-core, gsap)"
if [ ! -d node_modules/@sparticuz/chromium ]; then
  npm i @napi-rs/canvas hyperframes @sparticuz/chromium puppeteer-core gsap --no-audit --no-fund
else
  echo "  ya instalados"
fi

echo "[2/5] python: imageio-ffmpeg (ffmpeg), numpy, Pillow"
python3 -c "import imageio_ffmpeg" 2>/dev/null || pip install --break-system-packages imageio-ffmpeg numpy Pillow

echo "[3/5] extrayendo Chromium 158 + librerías NSS a /tmp"
if [ ! -x /tmp/chromium ]; then
  node -e "require('@sparticuz/chromium').default.executablePath().then(p=>console.log('  chromium:',p))"
fi
if [ ! -d /tmp/al2023 ]; then
  node -e "const {inflate}=require('@sparticuz/chromium');const {join}=require('path');Promise.all([inflate(join('node_modules/@sparticuz/chromium/bin','al2023.tar.br')),inflate(join('node_modules/@sparticuz/chromium/bin','fonts.tar.br'))]).then(r=>console.log('  libs:',r))"
fi

echo "[4/5] ffmpeg + ffprobe en /home/user/bin"
mkdir -p /home/user/bin
[ -x /home/user/bin/ffmpeg ] || ln -sf "$(python3 -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')" /home/user/bin/ffmpeg
if [ ! -x /home/user/bin/ffprobe ]; then
  mkdir -p /tmp/ffp && cd /tmp/ffp
  curl -s https://registry.npmjs.org/ffprobe-static/-/ffprobe-static-3.1.0.tgz -o ffp.tgz
  tar xzf ffp.tgz --wildcards "package/bin/linux/x64/*"
  chmod +x package/bin/linux/x64/ffprobe
  ln -sf /tmp/ffp/package/bin/linux/x64/ffprobe /home/user/bin/ffprobe
  cd "$(dirname "$0")"
fi

echo "[5/5] prueba de render (composición 2 s si existe projects/test-motor)"
if [ -d ../projects/test-motor ]; then
  (cd ../projects/test-motor && \
   HYPERFRAMES_BROWSER_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib PATH="/home/user/bin:$PATH" \
   ../../tools/node_modules/.bin/hyperframes render . --end=2 -o renders/test_motor.mp4 --quiet \
   && echo "  render OK: projects/test-motor/renders/test_motor.mp4")
else
  echo "  (sin proyecto de prueba; crea uno con: npx hyperframes init <nombre> --resolution portrait)"
fi

cat <<'EOF'

MOTOR LISTO. Variables para usar HyperFrames:
  export HYPERFRAMES_BROWSER_PATH=/tmp/chromium
  export LD_LIBRARY_PATH=/tmp/al2023/lib
  export PATH=/home/user/bin:$PATH

Notas: ver tools/MOTOR_NOTAS.md
EOF
