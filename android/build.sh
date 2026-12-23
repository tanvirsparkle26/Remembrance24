#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to android-36/android.jar}"
: "${TOOLS:?Set TOOLS to Android build-tools 35 or newer}"
: "${SIGNING_DIR:?Set SIGNING_DIR to a private signing folder}"
export PATH="$TOOLS:$PATH"
mkdir -p build/classes build/dex
aapt2 compile --dir res -o build/resources.zip
aapt2 link -I "$ANDROID_JAR" -A assets --manifest AndroidManifest.xml -o build/base.apk build/resources.zip
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$TOOLS/core-lambda-stubs.jar:$ANDROID_JAR" -d build/classes src/site/hatchable/remembrance24/*.java
d8 --lib "$ANDROID_JAR" --min-api 26 --output build/dex build/classes/site/hatchable/remembrance24/*.class
(cd build/dex; zip -q ../base.apk classes.dex)
zipalign -p -f 4 build/base.apk build/aligned.apk
apksigner sign --ks "$SIGNING_DIR/owner.p12" --ks-pass "file:$SIGNING_DIR/pass" --ks-key-alias r24 --out build/Remembrance24.apk build/aligned.apk
apksigner verify --verbose --print-certs build/Remembrance24.apk
aapt dump badging build/Remembrance24.apk | head -n 14
: "${BUNDLETOOL:?Set BUNDLETOOL to bundletool-all.jar}"
aapt2 link --proto-format -I "$ANDROID_JAR" -A assets --manifest AndroidManifest.xml -o build/proto.zip build/resources.zip
mkdir -p build/module/{manifest,dex}
unzip -op build/proto.zip AndroidManifest.xml >build/module/manifest/AndroidManifest.xml
unzip -qo build/proto.zip resources.pb 'assets/*' 'res/*' -d build/module
cp build/dex/classes.dex build/module/dex/
(cd build/module && zip -qr ../base.zip manifest res resources.pb dex assets)
java -jar "$BUNDLETOOL" build-bundle --modules=build/base.zip --output=build/Remembrance24.aab --overwrite
java -m jdk.jartool/sun.security.tools.jarsigner.Main -keystore "$SIGNING_DIR/owner.p12" -storepass:file "$SIGNING_DIR/pass" build/Remembrance24.aab r24
java -jar "$BUNDLETOOL" validate --bundle=build/Remembrance24.aab
java -m jdk.jartool/sun.security.tools.jarsigner.Main -verify build/Remembrance24.aab
