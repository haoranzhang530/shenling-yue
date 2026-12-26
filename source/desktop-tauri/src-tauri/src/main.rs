#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

struct ServerChild(Mutex<Option<Child>>);

fn candidate_server_paths() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            out.push(dir.join("server.py"));
            out.push(dir.join("resources").join("server.py"));
            out.push(dir.join("..").join("Resources").join("server.py"));
        }
    }
    out.push(PathBuf::from("server.py"));
    out
}

fn python_names() -> Vec<&'static str> {
    if cfg!(target_os = "windows") {
        vec!["py", "python", "python3"]
    } else {
        vec!["python3", "python"]
    }
}

fn wait_for_port(port: u16) -> bool {
    for _ in 0..30 {
        if std::net::TcpStream::connect(("127.0.0.1", port)).is_ok() {
            return true;
        }
        thread::sleep(Duration::from_millis(250));
    }
    false
}

fn start_server(port: u16) -> Option<Child> {
    let script = candidate_server_paths().into_iter().find(|p| Path::new(p).is_file())?;
    let workdir = script.parent()?.to_path_buf();
    for py in python_names() {
        let mut cmd = Command::new(py);
        if py == "py" {
            cmd.arg("-3");
        }
        if cfg!(target_os = "windows") {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        let child = cmd
            .arg(&script)
            .arg(port.to_string())
            .arg("--host")
            .arg("127.0.0.1")
            .current_dir(&workdir)
            .spawn();
        if let Ok(c) = child {
            if wait_for_port(port) {
                return Some(c);
            }
            let mut c = c;
            let _ = c.kill();
        }
    }
    None
}

fn main() {
    let port: u16 = 8080;
    let child = start_server(port);
    let use_local = child.is_some();

    tauri::Builder::default()
        .manage(ServerChild(Mutex::new(child)))
        .setup(move |app| {
            let url = if use_local {
                WebviewUrl::External(format!("http://127.0.0.1:{}/index.html", port).parse().unwrap())
            } else {
                WebviewUrl::App("index.html".into())
            };
            WebviewWindowBuilder::new(app, "main", url)
                .title("Shenling Yue")
                .inner_size(1360.0, 900.0)
                .min_inner_size(960.0, 640.0)
                .build()?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(state) = window.try_state::<ServerChild>() {
                    if let Ok(mut guard) = state.0.lock() {
                        if let Some(mut c) = guard.take() {
                            let _ = c.kill();
                        }
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Shenling Yue");
}
