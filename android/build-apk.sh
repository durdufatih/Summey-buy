#!/usr/bin/env bash
# Kaos Arena APK'sını Gradle/Android SDK olmadan, Ubuntu'nun Android araçlarıyla derler.
# Gerekli paketler: sudo apt-get install aapt apksigner dalvik-exchange zipalign android-sdk-platform-23 default-jdk
set -euo pipefail
cd "$(dirname "$0")"
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0.$VERSION_CODE}"
ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
OUT="${OUT:-../apk/KaosArena.apk}"
B=build/manual
rm -rf "$B" && mkdir -p "$B/classes" "$B/assets" "$B/gen" "$(dirname "$OUT")"

# Oyun dosyaları (tek kaynak: ../oyun)
cp -r ../oyun/. "$B/assets/"

# 1) Kaynaklar + R.java
aapt package -f -m -J "$B/gen" -M app/src/main/AndroidManifest.xml -S app/src/main/res -I "$ANDROID_JAR" \
  --min-sdk-version 21 --target-sdk-version 23 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -A "$B/assets" -F "$B/unsigned.apk"

# 2) Java -> class -> dex
javac -source 8 -target 8 -nowarn -bootclasspath "$ANDROID_JAR" -d "$B/classes" \
  $(find app/src/main/java "$B/gen" -name '*.java') 2>&1 | grep -v -E "bootstrap|warning|^Note|JAVA_TOOL|_JAVA_OPTIONS" || true
dalvik-exchange --dex --output="$B/classes.dex" "$B/classes"
( cd "$B" && aapt add unsigned.apk classes.dex >/dev/null )

# 3) Hizala + imzala
zipalign -f 4 "$B/unsigned.apk" "$B/aligned.apk"
apksigner sign --ks kaos-arena.keystore --ks-pass pass:kaosarena --key-pass pass:kaosarena --ks-key-alias kaos --v4-signing-enabled false \
  --out "$OUT" "$B/aligned.apk"
apksigner verify "$OUT"
echo "APK hazır: $OUT ($(du -h "$OUT" | cut -f1))"
