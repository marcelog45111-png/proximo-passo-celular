#!/usr/bin/env bash
# Prova no simulador do iPhone, no Mac do GitHub: o app abre, a ponte com o nativo responde, a pagina tem
# Web Crypto (sem ele o login e a sincronizacao nao funcionam) e o descanso aparece como Atividade ao Vivo
# na Dynamic Island. Salva as fotos e o registro em ios-app/build/prova/.
set -euo pipefail
cd "$(dirname "$0")/../ios/App"
PROVA=../../build/prova
mkdir -p "$PROVA"
ID=io.github.marcelog45111.proximopasso

# O teste so entra nesta compilacao (a do .ipa sai sem ele: o ipa.sh devolve o index.html).
cp App/public/index.html /tmp/index-original.html
cp ../../scripts/teste-nativo.js App/public/teste-nativo.js
sed -i '' 's#</body>#<script src="teste-nativo.js"></script></body>#' App/public/index.html

xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath ../../build/sim \
  CODE_SIGNING_ALLOWED=NO build | tail -n 5

cp /tmp/index-original.html App/public/index.html
rm App/public/teste-nativo.js

UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
d = json.load(sys.stdin)["devices"]
op = [(r, x) for r, xs in d.items() if "iOS" in r for x in xs if x["name"].startswith("iPhone") and "Pro" in x["name"]]
op.sort(key=lambda t: t[0])
print(op[-1][1]["udid"])')
echo "Simulador: $UDID"
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" ../../build/sim/Build/Products/Debug-iphonesimulator/App.app
(xcrun simctl launch --console-pty "$UDID" "$ID" > "$PROVA/console.txt" 2>&1 &)
sleep 10
xcrun simctl io "$UDID" screenshot "$PROVA/1-app-10s.png"
sleep 15
xcrun simctl io "$UDID" screenshot "$PROVA/1-app-25s.png"
# Sai do app: a Atividade ao Vivo fica na Dynamic Island.
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
sleep 5
xcrun simctl io "$UDID" screenshot "$PROVA/2-dynamic-island.png"
xcrun simctl terminate "$UDID" "$ID" || true
sleep 1
echo "----- o que o app disse -----"
grep -a "pp-teste\|pp-nativo" "$PROVA/console.txt" || true
grep -aq '\[pp-teste\] fim ok' "$PROVA/console.txt" || { echo "FALHOU: o teste nao terminou"; tail -n 60 "$PROVA/console.txt"; exit 1; }
