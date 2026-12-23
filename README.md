# Remembrance24

[Website](https://remembrance24.hatchable.site/) · [বাংলা](https://remembrance24.hatchable.site/?lang=bn) · [Android installation and updates](https://remembrance24.hatchable.site/android) · [Download APK](https://github.com/tanvirsparkle26/Remembrance24/raw/main/downloads/Remembrance24.apk)

Remembrance24 brings people together for daily Darood Sharif and dhikr. Join a community with email, count privately as a guest or keep an offline tasbih on Android. The interface supports English and Bangla.

## Website and service

- **website/** contains the bilingual Hatchable deployment, public assets, community features, PostgreSQL migrations and server endpoints. Run `npm install` and `npm run build` there to regenerate the JavaScript from the frontend snapshot and translations. The generated files are included.
- **service/** contains the Cloudflare Worker and D1 account and challenge service, its original React client and local SQLite development server. With Node 24, run `npm ci`, `npm test` and `npm run dev` in that directory. The local client covers the core service. The full bilingual frontend depends on Hatchable authentication and events.

Keep credentials outside Git. An independent deployment requires its own database, hosted email configuration, trusted origins, service URL and shared relay secret. Configure the Worker binding and migrations before connecting the frontend. GitHub Pages alone cannot run these server endpoints.

## Android 1.3

The app supports Android 8 or later. It opens the hosted site and provides a separate offline counter that stores counts on the device. See [Android build notes](android/README.md) and [release checks](downloads/Testing.md). The [signed APK](downloads/Remembrance24.apk) and [checksum](downloads/SHA256SUMS) are included. The signed F-Droid repository is hosted on the project website. Its signing key and the Android signing key stay private.

![Offline tasbih in English and Bangla, rendered in Android tests](downloads/comparison.png)

## Developers

[Tanvir Hasan](https://tanvir-hasan.tanvir-hasan-5133.chatgpt.site/) and [Md. Nazim Uddin](https://remembrance24.hatchable.site/nazim-uddin)
