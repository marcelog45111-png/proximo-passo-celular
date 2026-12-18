#!/usr/bin/env bash
# Monta o projeto do iPhone no Mac do GitHub (macOS). Roda a partir da raiz do site publicado:
#   bash ios-app/scripts/montar.sh
# 1) copia o app web (o mesmo do PWA) para ios-app/www;
# 2) o Capacitor cria ios/App a partir do modelo dele (Swift Package Manager);
# 3) troca a tela do Capacitor pela nossa (registra o plugin PPNativo), o icone e a abertura;
# 4) o XcodeGen gera o projeto do Xcode com o app e a extensao de widgets (project.yml).
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=..

rm -rf www ios
mkdir -p www
for item in index.html estilo.css icone.png manifest.webmanifest biblioteca.json js vendor fontes; do
  cp -R "$SITE/$item" www/
done

npm ci --no-audit --no-fund
npx cap add ios --packagemanager SPM
npx cap sync ios

APP=ios/App/App
cp sobrepor/CapacitorView.swift "$APP/CapacitorView.swift"

# Icone: o do PWA (256 px) ampliado para 1024, sem transparencia.
sips -z 1024 1024 www/icone.png --out /tmp/icone.png >/dev/null
sips -s format jpeg /tmp/icone.png --out /tmp/icone.jpg >/dev/null
sips -s format png /tmp/icone.jpg --out "$APP/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png" >/dev/null

# Abertura: fundo escuro liso (a cor do app), no lugar da imagem do Capacitor.
python3 - "$APP/Assets.xcassets/Splash.imageset" <<'PY'
import struct, sys, zlib, pathlib
def png(cor):
    linha = b'\x00' + bytes(cor)
    def bloco(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + bloco(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) + bloco(b'IDAT', zlib.compress(linha)) + bloco(b'IEND', b'')
pasta = pathlib.Path(sys.argv[1])
for f in pasta.glob('*.png'):
    f.write_bytes(png((7, 10, 9)))
PY

rm -rf ios/App/App.xcodeproj
cp project.yml ios/App/project.yml
(cd ios/App && xcodegen generate --spec project.yml)
echo "Projeto pronto em ios-app/ios/App"
