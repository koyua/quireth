use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};

use serde::Deserialize;

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
use tauri::window::Color;
#[cfg(target_os = "windows")]
use tauri::window::{Effect, EffectsBuilder};
use tauri::{AppHandle, Manager, WebviewWindow, WebviewWindowBuilder};

static WINDOW_COUNTER: AtomicU32 = AtomicU32::new(1);

static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);

pub fn open_new_window(app: &AppHandle) -> Result<(), String> {
    open_session_window(app, true).map(|_| ())
}

fn configure_session_window(config: &mut tauri::utils::config::WindowConfig, reveal: bool) {
    config.visible = reveal;
    config.focus = reveal;
}

pub fn open_session_window(app: &AppHandle, reveal: bool) -> Result<WebviewWindow, String> {
    let mut config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == "main")
        .ok_or("missing main window config")?
        .clone();

    configure_session_window(&mut config, reveal);
    let id = WINDOW_COUNTER.fetch_add(1, Ordering::Relaxed);
    config.label = if reveal {
        format!("window-{id}")
    } else {
        format!("quick-session-{}", uuid::Uuid::new_v4())
    };

    let build = || {
        WebviewWindowBuilder::from_config(app, &config)
            .map_err(|err| err.to_string())?
            .build()
            .map_err(|err| err.to_string())
    };
    let window = build()?;

    #[cfg(target_os = "macos")]
    crate::macos::install(&window);

    #[cfg(not(target_os = "macos"))]
    {
        let _ = window.set_decorations(false);
        let _ = window.set_shadow(true);
    }

    if reveal {
        let _ = window.set_focus();
    }
    Ok(window)
}

/// The page colour to fill the window with when glass is off. Not a constant:
/// Linux can turn glass off in dark mode, not just light.
#[derive(Clone, Copy, Deserialize)]
pub struct Rgb {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

// macOS hands the components to AppKit instead, so it has no use for this.
#[cfg(any(target_os = "windows", target_os = "linux"))]
impl Rgb {
    fn fill(self) -> Color {
        Color(self.r, self.g, self.b, 255)
    }
}

/// Desktop blur goes on after the first UI paint and only in dark mode.
#[tauri::command]
pub fn set_window_glass_enabled(
    window: WebviewWindow,
    enabled: bool,
    background: Rgb,
    opacity: Option<f64>,
) -> bool {
    #[cfg(target_os = "macos")]
    {
        if enabled {
            // The floating panel's native layer owns its rounded fill. A
            // nonzero under-page background would add a square surface below it.
            let _ = window.set_background_color(Some(Color(0, 0, 0, 3)));
            return crate::macos::enable_glass(&window, background, opacity);
        } else {
            crate::macos::disable_glass(&window, background.r, background.g, background.b);
        }
    }
    #[cfg(target_os = "windows")]
    {
        if enabled {
            let _ = window.set_background_color(Some(Color(0, 0, 0, 0)));
            let _ = window.set_effects(EffectsBuilder::new().effect(Effect::Acrylic).build());
        } else {
            let _ = window.set_effects(None);
            let _ = window.set_background_color(Some(background.fill()));
        }
    }
    #[cfg(target_os = "linux")]
    {
        // No system blur API on Linux: transparency only. The compositor
        // (e.g. Mutter) blends the translucent CSS glass over the desktop.
        let _ = window.set_background_color(Some(if enabled {
            Color(0, 0, 0, 0)
        } else {
            background.fill()
        }));
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    {
        let _ = (window, enabled, background);
    }
    #[cfg(not(target_os = "macos"))]
    let _ = opacity;
    // Only macOS paints the shared glass tint natively. Other platforms and
    // callers without an opacity keep their existing CSS backgrounds.
    false
}

pub fn is_workspace_window(_label: &str) -> bool {
    true
}

/// Every workspace window, sorted by label.
pub fn workspace_windows(app: &AppHandle) -> Vec<WebviewWindow> {
    let mut windows: Vec<WebviewWindow> = app
        .webview_windows()
        .into_values()
        .filter(|window| is_workspace_window(window.label()))
        .collect();
    windows.sort_by(|a, b| a.label().cmp(b.label()));
    windows
}

pub fn show_hidden_or_open_new(app: &AppHandle) -> Result<(), String> {
    let windows = workspace_windows(app);
    if windows.is_empty() {
        return open_new_window(app);
    }
    for window in &windows {
        let _ = window.unminimize();
        let _ = window.show();
    }
    windows
        .first()
        .ok_or_else(|| "missing window".to_string())?
        .set_focus()
        .map_err(|err| err.to_string())
}

/// window-state can restore a window as hidden after a quit-while-hidden.
pub fn ensure_launch_window_visible(app: &AppHandle) {
    let windows = workspace_windows(app);
    if windows.is_empty() {
        return;
    }
    let any_visible = windows
        .iter()
        .any(|window| window.is_visible().unwrap_or(false));
    if any_visible {
        return;
    }
    let _ = show_hidden_or_open_new(app);
}

pub fn allow_exit() -> bool {
    ALLOW_EXIT.load(Ordering::SeqCst)
}

/// Quit as soon as every window is visible, so window-state saves a visible
/// window. There is no unsaved turn to poll for: lessons and practice write
/// through as they happen.
pub fn request_quit(app: &AppHandle) {
    ALLOW_EXIT.store(true, Ordering::SeqCst);
    for window in workspace_windows(app) {
        let _ = window.show();
    }
    app.exit(0);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn workspace_windows_are_the_only_windows() {
        assert!(is_workspace_window("main"));
        assert!(is_workspace_window("session-123"));
    }

    #[test]
    fn background_session_creation_overrides_main_windows_visible_and_focus_defaults() {
        let mut config = tauri::utils::config::WindowConfig {
            visible: true,
            focus: true,
            ..Default::default()
        };
        configure_session_window(&mut config, false);
        assert!(!config.visible);
        assert!(!config.focus);
    }

    #[test]
    fn explicit_reveal_creates_a_visible_focused_session_window() {
        let mut config = tauri::utils::config::WindowConfig {
            visible: false,
            focus: false,
            ..Default::default()
        };
        configure_session_window(&mut config, true);
        assert!(config.visible);
        assert!(config.focus);
    }
}
