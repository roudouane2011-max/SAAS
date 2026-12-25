// EL GOLEA CLOUD — Tauri desktop shell (Phase 8B, Wave 9D activation)
//
// The desktop app embeds the SAME web build (../dist) as the PWA. The only
// difference from the browser version is the device-local database:
//   - Web/PWA  → IndexedDB queue
//   - Desktop  → SQLite via tauri-plugin-sql (`sqlite:elgolea-local.db`)
// Both push to the identical idempotent sync API (/api/sync/push); the
// cloud (PostgreSQL) stays the source of truth.
//
// Wave 9D: `device_fingerprint_material` returns stable, non-secret machine
// material (host + user env vars) which the TypeScript side SHA-256-hashes
// before it ever leaves the device — only the hex fingerprint is sent to
// POST /api/storefront/licenses/activate. NOTE: this command is static
// source (no Rust toolchain in the cloud sandbox) — run `cargo check` /
// `npm run desktop:build` on a machine with the Tauri prerequisites before
// shipping a desktop binary.
#[tauri::command]
fn device_fingerprint_material() -> String {
    let get = |key: &str| std::env::var(key).unwrap_or_default();
    format!(
        "tauri2|{}|{}|{}|{}",
        get("COMPUTERNAME"),
        get("HOSTNAME"),
        get("USERNAME"),
        get("USER")
    )
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .build(),
        )
        .invoke_handler(tauri::generate_handler![device_fingerprint_material])
        .run(tauri::generate_context!)
        .expect("error while running EL GOLEA CLOUD desktop");
}
