# EL GOLEA CLOUD — Flutter Mobile (Phase 8C)

One app **configured by the purchased program type**: after login the app calls
`GET /api/mobile/config` and unlocks only the modules the tenant subscribed to
(POS quick-sale, school tuition, clinic agenda, business dashboard...).
All cashier operations are written to a **local SQLite queue**
(`elgolea-local.db`, table `sync_ops`) and pushed idempotently to
`POST /api/sync/push` with `source: 'flutter'` — the same sync engine as the
web PWA (IndexedDB) and the Tauri desktop (SQLite). **PostgreSQL in the cloud
remains the source of truth.**

Architecture: `docs/ADR-011-flutter-mobile.md` in the repo root.

## Bootstrap (platform folders are generated, Dart code is committed)

Flutter/Dart is not available in the cloud sandbox, so `android/`/`ios/`
glue is generated on your machine around the committed `lib/`:

```bash
cd mobile
flutter create . --project-name elgolea_cloud_mobile   # generates android/ ios/ web/
flutter pub get

# Android emulator (default API target http://10.0.2.2:3000 = host machine)
flutter run

# Real device / production origin:
flutter run --dart-define=API_BASE_URL=https://api.elgoleacloud.dz
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000   # LAN dev

# Release builds:
flutter build apk --release
flutter build appbundle --release   # Play Store
flutter build ios --release         # App Store (macOS host required)
```

## Notes

- **Android release builds** need Internet permission in `android/app/src/main/AndroidManifest.xml`:
  `<uses-permission android:name="android.permission.INTERNET"/>` (debug template already includes it).
- **iOS cleartext HTTP** (dev only): add an ATS exception for your dev host, or use HTTPS.
- Demo accounts (seed, development only — production randomizes/rotates seed passwords): `retail@nokhba.vip` / `school@nokhba.vip` / `founder@nokhba.vip` — password `vip2026`.
  The home screen differs per account because modules come from the tenant's real subscriptions.
- Offline flow: queue a sale with the network off → it waits in SQLite →
  reconnect triggers auto-flush (`connectivity_plus`) → server applies it
  exactly once (retries become `duplicate` receipts).

## Layout

| File | Role |
|---|---|
| `lib/main.dart` | Entry, login, module-configured home, auto-flush on reconnect |
| `lib/core/app_config.dart` | API base URL (dart-define), sync paths, `source='flutter'` |
| `lib/core/local_store.dart` | SQLite queue (`sync_ops`) — same schema as desktop |
| `lib/core/sync_client.dart` | `/api/mobile/config`, login, batched `/api/sync/push` |
| `lib/core/module_map.dart` | Offline fallback mirror of the server module map |
| `lib/screens/pos_screen.dart` | Quick-sale queueing (POS module) |
| `lib/screens/tuition_screen.dart` | Tuition receipt queueing (School module) |
