# Atrium

Notes, tasks, calendar, habits and focus timer. Android app and web version, synced with Firebase,
with two-way Google Calendar sync and Google Drive backups.

## How it is built
Every push to `main` runs **.github/workflows/build.yml**, which:
1. builds the web app (`www/` + `src/platform.js` → `dist/`),
2. builds and signs the Android app → a release called `v1.0.N` with **Atrium.apk** attached,
3. publishes the web version to GitHub Pages.

## Files you might edit
- `www/js/config.js`: your Firebase web config
- `android/app/google-services.json`: from Firebase (Android app `com.atrium.notes`)
- Secrets (Settings → Secrets and variables → Actions): `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`

## Firestore rules
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
