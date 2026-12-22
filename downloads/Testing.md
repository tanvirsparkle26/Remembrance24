# Remembrance24 1.1 testing notes

The direct download from https://remembrance24.hatchable.site/Remembrance24.apk matched the signed local APK byte for byte. The release uses package site.hatchable.remembrance24, version code 2 and the same signing certificate as the version 1.0 direct download.

## Passed

- The English and Bangla site loaded on mobile and desktop. Repeated English navigation on 390 and 1280 pixel layouts kept one header and one highlighted section. The Bangla homepage fit all six tested widths from 360 through 1280 pixels.
- The old mobile login route redirected to email login. Screens for email registration, login, password recovery, the two developers, community feed, prayers, mosques and app download loaded. A guest count survived the change back to English.
- The hosted backend rejected the old mobile code actions and denied unauthenticated admin access and posting. The server retains historical data.
- The Android activity passed 17 automated test runs in Robolectric, including repeated checks across Android 8, 11, 14 and 15. Coverage included offline counting, preserving 33 as ৩৩ after a language change and reopening, reset confirmation and cancellation, failed-page fallback, back navigation, restricted origins, file access, content access and mixed content.
- The two Android views in comparison.png are renders of the app’s native offline counter under Robolectric on Android 14. They show the interface in English and Bangla. They are simulated previews.
- The signed Android App Bundle passed bundletool validation and JAR signature verification. The signing certificate is self-signed. Bundletool generated APKs for Android 8 and Android 16 arm64 configurations using English and Bangla locale preferences. Both passed apksigner verification.

## Outstanding checks

The software emulator repeatedly restarted Android system services before a full boot. Full-device installation, update from 1.0, embedded WebView behavior, real account verification and recovery, background audio and live location permission flows still need end-to-end verification. These tests do not constitute a security audit.

Google Play submission needs access to the developer’s Play Console. The listing copy, icon and feature graphic are drafts. Store approval, production access and account-specific testing requirements have not been established.
