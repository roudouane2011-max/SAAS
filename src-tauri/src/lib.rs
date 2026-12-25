// EL GOLEA CLOUD — Tauri desktop shell (Phase 8B)
//
// The desktop app embeds the SAME web build (../dist) as the PWA. The only
// difference from the browser version is the device-local database:
//   - Web/PWA  → IndexedDB queue
//   - Desktop  → SQLite via tauri-plugin-sql (`sqlite:elgolea-local.db`)
// Both push to the identical idempotent sync API (/api/sync/push); the
// cloud (PostgreSQL) stays the source of truth.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running EL GOLEA CLOUD desktop");
}
