#!/bin/bash
set -euo pipefail
rid=${1:?osx-arm64 or osx-x64}
case "$rid" in
 osx-arm64) arch=AppleSilicon ;;
 osx-x64) arch=Intel ;;
 *) exit 2 ;;
esac
app="artifacts/$rid/GymAssistant.app"
mkdir -p "$app/Contents/MacOS"
dotnet publish GymAssistant.csproj -c Release -r "$rid" --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:DebugType=None -o "artifacts/$rid/out"
cp "artifacts/$rid/out/GymAssistant" "$app/Contents/MacOS/"
chmod +x "$app/Contents/MacOS/GymAssistant"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>GymAssistant</string>
<key>CFBundleIdentifier</key><string>io.github.stypa1110.gymassistant</string>
<key>CFBundleName</key><string>GymAssistant</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSUIElement</key><true/>
</dict></plist>
PLIST
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" "artifacts/GymAssistant-macOS-$arch.zip"
