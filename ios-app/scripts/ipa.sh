#!/usr/bin/env bash
# O .ipa sem assinatura de verdade (so a assinatura local "-", que guarda as permissoes que o app pede).
# O SideStore assina de novo no iPhone com a conta Apple gratuita da pessoa.
#   bash ios-app/scripts/ipa.sh <versao> <build>
set -euo pipefail
VERSAO=${1:-1.0.0}
BUILD=${2:-1}
cd "$(dirname "$0")/../ios/App"
SAIDA=../../dist
mkdir -p "$SAIDA"

xcodebuild -project App.xcodeproj -scheme App -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath ../../build/ipa \
  MARKETING_VERSION="$VERSAO" CURRENT_PROJECT_VERSION="$BUILD" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build | tail -n 5

APP=../../build/ipa/Build/Products/Release-iphoneos/App.app
test -d "$APP/PlugIns/Widgets.appex" || { echo "FALHOU: a extensao de widgets nao entrou no app"; exit 1; }
if [ -d "$APP/Frameworks" ]; then
  for f in "$APP"/Frameworks/*; do codesign -f -s - "$f"; done
fi
codesign -f -s - "$APP/PlugIns/Widgets.appex"
codesign -f -s - --entitlements App/App.entitlements "$APP"
codesign -d --entitlements - "$APP" 2>/dev/null | head -n 20 || true

rm -rf /tmp/Payload && mkdir -p /tmp/Payload
cp -R "$APP" /tmp/Payload/
(cd /tmp && rm -f ProximoPasso.ipa && zip -qry ProximoPasso.ipa Payload)
mv /tmp/ProximoPasso.ipa "$SAIDA/ProximoPasso.ipa"
ls -l "$SAIDA/ProximoPasso.ipa"
