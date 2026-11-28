mod capture;
mod ocr;

use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, PhysicalPosition,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RegionOcrResult {
    text: String,
    snippet_data_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GumroadVerifyResult {
    success: bool,
    message: String,
    email: Option<String>,
    uses: Option<u64>,
}

const GUMROAD_PRODUCT_ID: &str = "y5yhz51cAjcqU7-u0OjtAQ==";

#[tauri::command]
fn verify_gumroad_license(license_key: String) -> Result<GumroadVerifyResult, String> {
    let trimmed = license_key.trim();
    if trimmed.is_empty() {
        return Ok(GumroadVerifyResult {
            success: false,
            message: "Please enter a valid Gumroad license key.".to_string(),
            email: None,
            uses: None,
        });
    }

    let mut resp = ureq::post("https://api.gumroad.com/v2/licenses/verify")
        .send_form([
            ("product_id", GUMROAD_PRODUCT_ID),
            ("license_key", trimmed),
            ("increment_uses_count", "true"),
        ])
        .map_err(|e| format!("Network error contacting Gumroad: {e}"))?;

    let json: serde_json::Value = resp
        .body_mut()
        .read_json()
        .map_err(|e| format!("Invalid response from Gumroad: {e}"))?;

    let success = json.get("success").and_then(|v| v.as_bool()).unwrap_or(false);
    let uses = json.get("uses").and_then(|v| v.as_u64());
    let email = json
        .get("purchase")
        .and_then(|p| p.get("email"))
        .and_then(|e| e.as_str())
        .map(|s| s.to_string());
    let message = if success {
        "License activated successfully!".to_string()
    } else {
        json.get("message")
            .and_then(|m| m.as_str())
            .unwrap_or("Invalid or expired Gumroad license key.")
            .to_string()
    };

    Ok(GumroadVerifyResult {
        success,
        message,
        email,
        uses,
    })
}

#[tauri::command]
fn get_platform() -> &'static str {
    std::env::consts::OS
}

#[tauri::command]
fn capture_screen() -> Result<capture::ScreenCaptureResult, String> {
    capture::capture_primary_screen()
}

#[tauri::command]
fn ocr_region(
    source_path: String,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<RegionOcrResult, String> {
    let (cropped_path, snippet_data_url) =
        capture::crop_and_save_region(&source_path, x, y, width, height)?;
    let text = ocr::recognize_text_from_image(&cropped_path).unwrap_or_default();
    Ok(RegionOcrResult {
        text,
        snippet_data_url,
    })
}

#[tauri::command]
fn ocr_full_screen(source_path: String) -> Result<String, String> {
    ocr::recognize_text_from_image(&source_path)
}

#[tauri::command]
fn show_window(app: tauri::AppHandle, label: String) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(&label) {
        let _ = win.unminimize();
        if label == "hover-alert" {
            let _ = win.set_always_on_top(true);
            let _ = win.set_visible_on_all_workspaces(true);
            win.show().map_err(|e| e.to_string())?;
        } else if label == "widget" {
            let _ = win.set_visible_on_all_workspaces(true);
            win.show().map_err(|e| e.to_string())?;
        } else {
            win.show().map_err(|e| e.to_string())?;
            win.set_focus().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
fn hide_window(app: tauri::AppHandle, label: String) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(&label) {
        win.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_widget_fixed_mode(app: tauri::AppHandle, fixed: bool) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("widget") {
        // Fixed to home screen = sits at normal desktop level (not always-on-top) & locked size
        let _ = win.set_visible_on_all_workspaces(true);
        win.set_always_on_top(!fixed).map_err(|e| e.to_string())?;
        win.set_resizable(!fixed).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn position_hover_window(app: tauri::AppHandle, position: String) -> Result<(), String> {
    let Some(win) = app.get_webview_window("hover-alert") else {
        return Ok(());
    };
    let monitor = app
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| win.current_monitor().ok().flatten());

    if let Some(mon) = monitor {
        let pos = mon.position();
        let size = mon.size();
        let win_size = win.outer_size().unwrap_or(tauri::PhysicalSize {
            width: 380,
            height: 175,
        });
        let margin = 28i32;
        #[cfg(target_os = "macos")]
        let top_inset = 44i32;
        #[cfg(not(target_os = "macos"))]
        let top_inset = 16i32;

        let ox = pos.x;
        let oy = pos.y;
        let sw = size.width as i32;
        let sh = size.height as i32;
        let ww = win_size.width as i32;
        let wh = win_size.height as i32;

        let (x, y) = match position.as_str() {
            "top-center" => (ox + (sw - ww) / 2, oy + top_inset),
            "top-left" => (ox + margin, oy + top_inset),
            "bottom-right" => (ox + sw - ww - margin, oy + sh - wh - margin - 40),
            "bottom-left" => (ox + margin, oy + sh - wh - margin - 40),
            "center" => (ox + (sw - ww) / 2, oy + (sh - wh) / 2),
            _ => (ox + sw - ww - margin, oy + top_inset), // top-right
        };

        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let show_dash =
                MenuItem::with_id(app, "show_dashboard", "Open Dashboard", true, None::<&str>)?;
            let quick_cap = MenuItem::with_id(
                app,
                "quick_capture",
                "Quick Capture (Text)",
                true,
                None::<&str>,
            )?;
            let screen_scan =
                MenuItem::with_id(app, "screen_scan", "Scan Screen", true, None::<&str>)?;
            let toggle_widget =
                MenuItem::with_id(app, "toggle_widget", "Toggle Widget", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Pic-Reminder", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&show_dash, &quick_cap, &screen_scan, &toggle_widget, &quit],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Pic-Reminder")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show_dashboard" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quick_capture" => {
                        let _ = app.emit("tray-quick-capture", ());
                    }
                    "screen_scan" => {
                        let _ = app.emit("tray-screen-scan", ());
                    }
                    "toggle_widget" => {
                        if let Some(w) = app.get_webview_window("widget") {
                            if w.is_visible().unwrap_or(false) {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                            }
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _tray = tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_platform,
            capture_screen,
            ocr_region,
            ocr_full_screen,
            show_window,
            hide_window,
            set_widget_fixed_mode,
            position_hover_window,
            verify_gumroad_license
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
