# Artha Mobile — Common Merchant App

Standalone Capacitor Android wrapper in `/home/ranga/Projects/Aminosoft/Artha/mobile` (mirroring `desktop/`).

- **One common app for all packages:** Loads the existing Artha Merchant Portal (`/merchant-login/`) so `Starter (FREE)`, `Basic`, `Professional`, `Premium`, `Enterprise`, `FixTrack`, `MarketGo`, `RentFlow`, `JewelPro`, `TechCare`, and `MedNote` all work through existing authentication and package/edition routing with zero duplicated React code.
- **Direct distribution (no Play Store / App Store):** Build the `.apk`, host it over HTTPS, and set `ARTHA_MOBILE_ANDROID_URL` on `backend-api` so the Artha Home Page displays the direct Android download button.
- **Credential Autofill & Security:** Uses Android WebView standard autofill (`username` / `current-password`) with the enhanced login screen; raw passwords and tokens are never persisted in client storage.

## Prerequisites

- Node.js 24 LTS (`npm`)
- JDK 21 (used automatically for Gradle 8.11 via `/usr/lib/jvm/java-21-openjdk-amd64` or `ARTHA_MOBILE_JAVA_HOME`; leaves backend Java 25 untouched) + Android SDK (defaults to `/home/ranga/Android/Sdk` or `ANDROID_HOME`)

## Setup & Tests

```sh
cd /home/ranga/Projects/Aminosoft/Artha/mobile
npm install
npm test
```

## Local Development (Android Emulator / Device)

1. Start `backend-api` on port `8080` and `frontend` on port `5173`.
2. Sync the mobile shell against the local frontend (defaults to `http://10.0.2.2:5173` for the Android Emulator; override with `ARTHA_MOBILE_DEV_ORIGIN`):

```sh
npm run cap:add:android   # first time only
npm run dev:sync
```

## Production Configuration & Building the APK

1. Copy the example config and set your hosted HTTPS origin (no path, query, or credentials):

```sh
cp config/production.example.json config/production.json
```

2. Build a debug or release `.apk` (outputs into `release/`):

```sh
npm run build:apk:debug
# or
npm run build:apk:release
```

3. Upload the signed `.apk` to your HTTPS download host and set `ARTHA_MOBILE_ANDROID_URL=https://<your-host>/artha-mobile.apk` in `backend-api` so the Home Page **Download for Android (.apk)** button goes live.
