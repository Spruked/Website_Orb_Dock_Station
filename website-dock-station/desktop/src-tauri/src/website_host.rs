//! ORBS Website Dock Station — native host.
//!
//! Follows the Desktop ORBS Dock Station host: one station window, a tray icon,
//! and closing the window hides it to the tray. Unlike the Desktop Dock, the
//! Website ORB does not run on this computer. It runs on the owner's website,
//! served by Orb Weaver, so docking and deploying are authenticated requests to
//! Orb Weaver made by the station UI. This host starts no ORB processes, opens
//! no local listeners and holds no credentials.

use tauri::{menu::{Menu, MenuItem}, tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, Manager};

const STATION: &str = "station";
const PRODUCT: &str = "ORBS Website Dock Station";

/// The assigned ORB's label, stamped into the Tauri config at packaging time
/// (packaging/stamp-deployment.mjs). None in a build that has no assignment.
fn dock_label(config: &tauri::Config) -> Option<String> {
    config.plugins.0.get("dock-station")?.get("label")?.as_str()
        .map(str::trim).filter(|label| !label.is_empty()).map(str::to_owned)
}

fn show_station(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window(STATION) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let label = dock_label(app.config());
            let name = label.as_deref().unwrap_or("Website Dock Station");
            let tooltip = label.as_ref().map_or_else(|| PRODUCT.to_owned(), |label| format!("{label} - {PRODUCT}"));
            let show = MenuItem::with_id(app, "show", format!("Show {name}"), true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", format!("Quit {name}"), true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            TrayIconBuilder::new()
                .icon(tauri::image::Image::from_bytes(include_bytes!("tray.png"))?)
                .tooltip(tooltip)
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_station(tray.app_handle());
                    }
                })
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_station(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing hides the station to the tray. Quitting is an explicit tray action.
            // Quitting the station never docks, deploys or stops the Website ORB.
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == STATION {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Unable to run the ORBS Website Dock Station");
}
