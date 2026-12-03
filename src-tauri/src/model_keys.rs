use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

const SERVICE: &str = "quireth.model";
const FILE_NAME: &str = "model-keys.json";

/// A provider id becomes a keychain account name, so keep it boring.
fn validate(provider: &str) -> Result<(), String> {
    let ok = !provider.is_empty()
        && provider.len() <= 64
        && provider
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if ok {
        Ok(())
    } else {
        Err(format!("invalid provider id: {provider}"))
    }
}

fn entry(provider: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, provider).map_err(|e| e.to_string())
}

fn keys_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join(FILE_NAME))
        .map_err(|e| e.to_string())
}

fn read_file(path: &Path) -> BTreeMap<String, String> {
    let Ok(text) = std::fs::read_to_string(path) else {
        return BTreeMap::new();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

fn write_file(path: &Path, keys: &BTreeMap<String, String>) -> Result<(), String> {
    if keys.is_empty() {
        match std::fs::remove_file(path) {
            Ok(()) => return Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
            Err(_) => {}
        }
    }
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let body = serde_json::to_string_pretty(keys).map_err(|e| e.to_string())?;
    let temporary = path.with_extension("json.tmp");
    std::fs::write(&temporary, body).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&temporary, std::fs::Permissions::from_mode(0o600))
            .map_err(|e| e.to_string())?;
    }
    std::fs::rename(&temporary, path).map_err(|e| e.to_string())
}

fn file_get(app: &AppHandle, provider: &str) -> Option<String> {
    let path = keys_path(app).ok()?;
    read_file(&path)
        .get(provider)
        .filter(|key| !key.is_empty())
        .cloned()
}

fn file_remove(app: &AppHandle, provider: &str) -> Result<(), String> {
    let path = keys_path(app)?;
    let mut keys = read_file(&path);
    if keys.remove(provider).is_some() {
        write_file(&path, &keys)?;
    }
    Ok(())
}

fn file_set(app: &AppHandle, provider: &str, key: &str) -> Result<(), String> {
    let path = keys_path(app)?;
    let mut keys = read_file(&path);
    keys.insert(provider.to_string(), key.to_string());
    write_file(&path, &keys)
}

/// Store one key.
///
/// The OS keychain is the home. Headless Linux — a server, a CI image, this
/// container — has no Secret Service, and there the keyring call fails. Rather
/// than make the app unusable there, the key falls back to a `0600` file in
/// the app config directory. The fallback is one key per provider, not a
/// second secret store; a successful keychain write removes the file entry so
/// there is never a stale copy.
#[tauri::command]
pub fn model_key_set(app: AppHandle, provider: String, key: String) -> Result<(), String> {
    validate(&provider)?;
    let key = key.trim();
    if key.is_empty() {
        return Err("The API key is empty.".into());
    }
    match entry(&provider).and_then(|entry| entry.set_password(key).map_err(|e| e.to_string())) {
        Ok(()) => {
            let _ = file_remove(&app, &provider);
            Ok(())
        }
        Err(_) => file_set(&app, &provider, key),
    }
}

#[tauri::command]
pub fn model_key_has(app: AppHandle, provider: String) -> Result<bool, String> {
    validate(&provider)?;
    if entry(&provider)
        .and_then(|entry| entry.get_password().map_err(|e| e.to_string()))
        .is_ok()
    {
        return Ok(true);
    }
    Ok(file_get(&app, &provider).is_some())
}

/// The key itself. Only the model request needs it, and it never leaves this
/// process except in that request's headers.
#[tauri::command]
pub fn model_key_get(app: AppHandle, provider: String) -> Result<Option<String>, String> {
    validate(&provider)?;
    if let Ok(key) =
        entry(&provider).and_then(|entry| entry.get_password().map_err(|e| e.to_string()))
    {
        return Ok(Some(key));
    }
    Ok(file_get(&app, &provider))
}

#[tauri::command]
pub fn model_key_delete(app: AppHandle, provider: String) -> Result<(), String> {
    validate(&provider)?;
    if let Ok(entry) = entry(&provider) {
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => {}
            Err(_) => {}
        }
    }
    file_remove(&app, &provider)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("quireth-model-keys-{}-{name}", std::process::id()))
    }

    #[test]
    fn file_round_trip_and_removal() {
        let path = scratch("round-trip").with_extension("json");
        let mut keys = BTreeMap::new();
        keys.insert("openai".to_string(), "sk-test".to_string());
        write_file(&path, &keys).unwrap();

        assert_eq!(
            read_file(&path).get("openai").map(String::as_str),
            Some("sk-test")
        );

        keys.remove("openai");
        write_file(&path, &keys).unwrap();
        assert!(!path.exists());
        assert!(read_file(&path).is_empty());
    }

    #[test]
    fn provider_ids_are_not_paths() {
        assert!(validate("openai").is_ok());
        assert!(validate("b-ai").is_ok());
        assert!(validate("../openai").is_err());
        assert!(validate("").is_err());
        assert!(validate("a/b").is_err());
    }
}
