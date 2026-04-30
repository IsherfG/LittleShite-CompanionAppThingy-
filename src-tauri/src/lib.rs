use std::process::Command;
use tauri::Manager;

fn osa(script: &str) -> Option<String> {
    Command::new("osascript")
        .args(["-e", script])
        .output()
        .ok()
        .and_then(|o| {
            let s = String::from_utf8_lossy(&o.stdout).trim().to_string();
            if s.is_empty() { None } else { Some(s) }
        })
}

#[tauri::command]
fn get_mouse_pos() -> Result<(f64, f64), String> {
    let out = osa("tell application \"System Events\" to get the position of the mouse")
        .unwrap_or_default();
    // AppleScript returns "x, y" format
    let cleaned = out.replace(&['{', '}', '(', ')'][..], "");
    let parts: Vec<f64> = cleaned.split(',').filter_map(|s| s.trim().parse().ok()).collect();
    if parts.len() >= 2 { Ok((parts[0], parts[1])) } else { Err("no mouse pos".into()) }
}

#[tauri::command]
fn set_mouse_pos(x: f64, y: f64) {
    let _ = osa(&format!(
        "tell application \"System Events\" to set the position of the mouse to {{{}, {}}}", x, y
    ));
}

#[tauri::command]
fn get_active_window_info() -> String {
    osa(
        r#"tell application "System Events"
            repeat with p in (every application process whose visible is true)
                set appName to name of p
                if appName is not equal to "shimeji" then
                    try
                        set win to front window of p
                        if exists win then
                            set winPos to position of win
                            set winSize to size of win
                            set x to item 1 of winPos
                            set y to item 2 of winPos
                            set w to item 1 of winSize
                            set h to item 2 of winSize
                            return appName & "|" & x & "," & y & "," & w & "," & h
                        end if
                    end try
                end if
            end repeat
            return "none"
        end tell"#
    ).unwrap_or_else(|| "error".to_string())
}

#[tauri::command]
fn shove_active_window() {
    let _ = osa(
        r#"tell application "System Events"
            repeat with p in (every application process whose visible is true)
                set appName to name of p
                if appName is not equal to "shimeji" then
                    try
                        set win to front window of p
                        if exists win then
                            set origPos to position of win
                            set ox to item 1 of origPos
                            set oy to item 2 of origPos

                            set position of win to {ox - 60, oy}
                            delay 0.06
                            set position of win to {ox - 40, oy - 30}
                            delay 0.06
                            set position of win to {ox + 10, oy - 50}
                            delay 0.06
                            set position of win to {ox + 50, oy - 20}
                            delay 0.06
                            set position of win to {ox + 20, oy + 15}
                            delay 0.06
                            set position of win to {ox + 80, oy}
                            delay 0.06
                            set position of win to {ox + 40, oy - 40}
                            delay 0.06
                            set position of win to {ox + 60, oy + 10}
                            delay 0.06
                            set position of win to {ox - 30, oy + 8}
                            delay 0.06
                            set position of win to {ox, oy}

                            exit repeat
                        end if
                    end try
                end if
            end repeat
        end tell"#
    );
}

#[tauri::command]
fn move_window(window: tauri::Window, x: f64, y: f64) {
    let _ = window.set_position(tauri::LogicalPosition::new(x, y));
}

#[tauri::command]
fn resize_and_center(window: tauri::Window, width: f64, height: f64) {
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let phy_w = (width * scale) as u32;
        let phy_h = (height * scale) as u32;
        let _ = window.set_size(tauri::PhysicalSize::new(phy_w, phy_h));
        let x = (size.width as i32 - phy_w as i32) / 2;
        let y = (size.height as i32 - phy_h as i32) / 2;
        let _ = window.set_position(tauri::PhysicalPosition::new(x, y.max(0)));
    }
}

#[tauri::command]
fn restore_bottom(window: tauri::Window, width: f64, height: f64) {
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let phy_w = (width * scale) as u32;
        let phy_h = (height * scale) as u32;
        let _ = window.set_size(tauri::PhysicalSize::new(phy_w, phy_h));
        let x = (size.width as i32 - phy_w as i32) / 2;
        let dock = (80.0 * scale) as i32;
        let y = size.height as i32 - phy_h as i32 - dock;
        let _ = window.set_position(tauri::PhysicalPosition::new(x, y.max(0)));
    }
}

#[tauri::command]
fn quit_app() { std::process::exit(0); }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();
            if let Ok(Some(monitor)) = window.primary_monitor() {
                let size = monitor.size();
                let scale = monitor.scale_factor();
                let logical_w: f64 = 200.0;
                let logical_h: f64 = 200.0;
                let dock_offset: f64 = 80.0;
                let phy_w = (logical_w * scale) as u32;
                let phy_h = (logical_h * scale) as u32;
                let phy_offset = (dock_offset * scale) as i32;
                let _ = window.set_size(tauri::PhysicalSize::new(phy_w, phy_h));
                let x = (size.width as i32 - phy_w as i32) / 2;
                let y = size.height as i32 - phy_h as i32 - phy_offset;
                let _ = window.set_position(tauri::PhysicalPosition::new(x, y.max(0)));
                let _ = window.show();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            move_window, resize_and_center, restore_bottom, quit_app,
            get_mouse_pos, set_mouse_pos,
            get_active_window_info, shove_active_window,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
