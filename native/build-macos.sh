#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p releases
work="$(mktemp -d "${TMPDIR:-/tmp}/shwann.XXXXXXXX")"
app="$work/image/Shwann.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp -R mac-common/. "$app/Contents/Resources/"
for arch in arm64 x86_64; do
  xcrun clang -arch "$arch" -mmacosx-version-min=11.0 -Os -fobjc-arc -fblocks \
    mac-source/Shwann.m -framework AppKit -framework Foundation -framework WebKit \
    -o "$work/$arch"
done
xcrun lipo -create "$work/arm64" "$work/x86_64" -output "$app/Contents/MacOS/Shwann"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Shwann</string>
<key>CFBundleExecutable</key><string>Shwann</string>
<key>CFBundleIdentifier</key><string>studio.shwann.mac</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.4.1</string>
<key>CFBundleVersion</key><string>20401</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSHighResolutionCapable</key><true/>
<key>LSMinimumSystemVersion</key><string>11.0</string>
</dict></plist>
PLIST
codesign --sign - "$app"
codesign --verify --strict "$app"
ln -s /Applications "$work/image/Applications"
hdiutil create -volname "Shwann" -srcfolder "$work/image" -format UDZO releases/Shwann-local.dmg
hdiutil verify releases/Shwann-local.dmg
