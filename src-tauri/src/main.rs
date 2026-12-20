#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    menu::{MenuBuilder, SubmenuBuilder},
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder,
};

fn open_lyrics(app: &AppHandle) -> tauri::Result<()> {
    if let Some(editor) = app.get_webview_window("lyrics") {
        editor.unminimize()?;
        return editor.set_focus();
    }
    WebviewWindowBuilder::new(app, "lyrics", WebviewUrl::App("crear-letras.html".into()))
        .title("Crear letras · SonCeibe Studio")
        .inner_size(1080.0, 800.0)
        .min_inner_size(560.0, 510.0)
        .use_https_scheme(true)
        .build()?;
    Ok(())
}

fn show_lyrics(app: &AppHandle) {
    if let Err(error) = open_lyrics(app) {
        eprintln!("No se pudo abrir el editor de letras: {error}");
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            if std::env::args_os().any(|arg| arg == "--letras") {
                open_lyrics(app.handle())?;
                return Ok(());
            }
            let studio_config = &app.config().app.windows[0];
            let studio_origin = match &studio_config.url {
                WebviewUrl::External(url) => Some(url.origin()),
                _ => None,
            };
            let handle = app.handle().clone();
            WebviewWindowBuilder::from_config(app.handle(), studio_config)?
                .on_navigation(move |url| {
                    if url.path() != "/studio/crear-letras.html" || studio_origin.as_ref() != Some(&url.origin()) {
                        return true;
                    }
                    let app = handle.clone();
                    // Finish the WebView2 navigation event before creating another window.
                    std::thread::spawn(move || {
                        let editor = app.clone();
                        let _ = app.run_on_main_thread(move || show_lyrics(&editor));
                    });
                    false
                })
                .build()?;

            let tools = SubmenuBuilder::new(app, "Studio")
                .text("create-lyrics", "Crear letras sin conexión")
                .build()?;
            app.set_menu(MenuBuilder::new(app).item(&tools).build()?)?;
            app.on_menu_event(|app, event| {
                if event.id().0.as_str() == "create-lyrics" {
                    show_lyrics(app);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar SonCeibe Studio");
}
