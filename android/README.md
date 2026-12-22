# Remembrance24 for Android 1.1

Package site.hatchable.remembrance24, version code 2. Supports Android 8 and later, targeting API 36. The site opens at https://remembrance24.hatchable.site in a restricted WebView. Use the language control on the site or the one beside Offline tasbih. Language changes persist on the device. Keep Android System WebView current.

The separate offline tasbih stores counts in private preferences. Guest website counts stay in the WebView profile. Neither contributes to member totals. Location is optional for nearby mosques. Web reminders depend on foreground playback and permissions.

## Rebuilding

Use Linux with OpenJDK 21, zip and unzip. Set ANDROID_JAR to Android SDK platform 36 android.jar, TOOLS to Android build-tools 35 or later, BUNDLETOOL to the bundletool-all.jar path and SIGNING_DIR to a protected directory outside the source tree containing owner.p12 (alias r24) and pass (the signing password). Run bash build.sh in a clean source tree. It creates and validates the APK and app bundle in build/. Future releases require an increased version code and the original signing identity for direct updates. Signing credentials are excluded.

Signing certificate SHA-256 1873b5004eaecdaf3801c9c1b22c404bbb275401e30c6947b21c06e1f054dce4

## Verification

The included JUnit tests use Robolectric 4.14.1 and JUnit 4.13.2 on a JVM with the compiled activity and Android framework on the classpath. They simulate Android and do not exercise real WebView rendering. For device testing, check updates from 1.0, Android back gestures, permission denial, the language switch, redirects, guest counts, author profiles, email verification, offline persistence and audio.
