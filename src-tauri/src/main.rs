#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::{fs, path::PathBuf};
use std::io::{Read, Write};
use std::sync::Mutex;

use portable_pty::*;
use tauri::{Emitter};

use notify::{Watcher, RecursiveMode, recommended_watcher};

#[derive(Serialize)]
pub struct FileNode {
  name: String,
  path: String,
  is_dir: bool,
  children: Option<Vec<FileNode>>,
}

fn build_tree(path: PathBuf) -> Option<FileNode> {
  let name = path.file_name()?.to_string_lossy().to_string();

  if path.is_dir() {
    let mut children = vec![];

    if let Ok(entries) = fs::read_dir(&path) {
      for entry in entries.flatten() {
        if let Some(child) = build_tree(entry.path()) {
          children.push(child);
        }
      }
    }

    Some(FileNode {
      name,
      path: path.to_string_lossy().to_string(),
      is_dir: true,
      children: Some(children),
    })
  } else {
    Some(FileNode {
      name,
      path: path.to_string_lossy().to_string(),
      is_dir: false,
      children: None,
    })
  }
}

#[tauri::command]
fn read_workspace(path: String) -> Option<FileNode> {
  build_tree(PathBuf::from(path))
}

#[tauri::command]
fn read_file(file_path: String) -> Result<String, String> {
  fs::read_to_string(&file_path).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_file(file_path: String, code: String) -> Result<(), String> {
  fs::write(&file_path, code).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_bin_dir() -> String {
  let manifest_dir = env!("CARGO_MANIFEST_DIR");
  std::path::Path::new(manifest_dir)
    .parent()
    .unwrap()
    .join("bin")
    .to_string_lossy()
    .to_string()
}

#[tauri::command]
fn run_iroh(file_path: String) -> Result<String, String> {
  let output = std::process::Command::new("java")
    .arg("-cp")
    .arg("/Users/hasnainsikora/Projects/interpreter/src")
    .arg("com.interpreter.iroh.Iroh")
    .arg(&file_path)
    .output()
    .map_err(|e| e.to_string())?;

  let mut result = String::new();
  result.push_str(&String::from_utf8_lossy(&output.stdout));
  result.push_str(&String::from_utf8_lossy(&output.stderr));

  Ok(result)
}

/* ─────────────────────────────
   PTY TERMINAL STATE
───────────────────────────── */

struct PtyState {
  writer: Mutex<Option<Box<dyn Write + Send>>>,
  master: Mutex<Option<Box<dyn MasterPty + Send>>>,
}

impl PtyState {
  fn new() -> Self {
    Self {
      writer: Mutex::new(None),
      master: Mutex::new(None),
    }
  }
}

/* ─────────────────────────────
   INIT REAL TERMINAL (PTY)
───────────────────────────── */

#[tauri::command]
fn init_pty(
  app: tauri::AppHandle,
  state: tauri::State<PtyState>,
  cwd: String,
  rows: u16,
  cols: u16,
) -> Result<(), String> {

  let pty_system = native_pty_system();

  let pair = pty_system
    .openpty(PtySize {
      rows: rows.max(24),
      cols: cols.max(80),
      pixel_width: 0,
      pixel_height: 0,
    })
    .map_err(|e| e.to_string())?;


    let mut cmd = CommandBuilder::new(
      if cfg!(target_os = "windows") { "cmd.exe" } else { "/bin/zsh" }
    );

    if !cfg!(target_os = "windows") {
      cmd.arg("-l");
    }

    cmd.cwd(&cwd);

    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");
    for key in ["PATH", "HOME", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "LC_CTYPE"] {
      if let Ok(val) = std::env::var(key) {
        cmd.env(key, val);
      }
    }
    if std::env::var("LANG").is_err() && std::env::var("LC_ALL").is_err() {
      cmd.env("LANG", "en_US.UTF-8");
    }

  pair
    .slave
    .spawn_command(cmd)
    .map_err(|e| e.to_string())?;

  let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
  let writer = pair.master.take_writer().map_err(|e| e.to_string())?;

  state.writer.lock().unwrap().replace(writer);
  state.master.lock().unwrap().replace(pair.master);

  let app_clone = app.clone();

  std::thread::spawn(move || {
    let mut buf = [0u8; 4096];
    let mut carry: Vec<u8> = Vec::new();

    loop {
      match reader.read(&mut buf) {
        Ok(n) if n > 0 => {
          carry.extend_from_slice(&buf[..n]);
          let valid_up_to = match std::str::from_utf8(&carry) {
            Ok(_) => carry.len(),
            Err(e) => e.valid_up_to(),
          };
          if valid_up_to > 0 {
            let output = String::from_utf8_lossy(&carry[..valid_up_to]).to_string();
            carry.drain(..valid_up_to);
            let _ = app_clone.emit("pty-output", output);
          }
          if carry.len() > 8 {
            let output = String::from_utf8_lossy(&carry).to_string();
            carry.clear();
            let _ = app_clone.emit("pty-output", output);
          }
        }
        _ => break,
      }
    }
  });

  Ok(())
}

#[tauri::command]
fn resize_pty(rows: u16, cols: u16, state: tauri::State<PtyState>) -> Result<(), String> {
  let guard = state.master.lock().unwrap();
  if let Some(master) = guard.as_ref() {
    master
      .resize(PtySize {
        rows,
        cols,
        pixel_width: 0,
        pixel_height: 0,
      })
      .map_err(|e| e.to_string())?;
  }
  Ok(())
}



#[tauri::command]
fn write_pty(input: String, state: tauri::State<PtyState>) -> Result<(), String> {
  let mut guard = state.writer.lock().unwrap();

  if let Some(writer) = guard.as_mut() {
    writer
      .write_all(input.as_bytes())
      .map_err(|e| e.to_string())?;
    writer.flush().ok();
  }

  Ok(())
}


#[tauri::command]
fn watch_workspace(path: String, app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel::<notify::Result<notify::Event>>();
        let mut watcher = match recommended_watcher(tx) {
            Ok(w) => w,
            Err(_) => return,
        };
        if watcher
            .watch(std::path::Path::new(&path), RecursiveMode::Recursive)
            .is_err()
        {
            return;
        }

        for res in rx {
            if let Ok(event) = res {
                let paths: Vec<String> = event
                    .paths
                    .iter()
                    .map(|p| p.to_string_lossy().to_string())
                    .collect();
                let _ = app.emit("workspace-changed", paths);
            }
        }
    });
}
fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .manage(PtyState::new())
    .invoke_handler(tauri::generate_handler![
      read_workspace,
      read_file,
      save_file,
      run_iroh,
      get_bin_dir,
      init_pty,
      write_pty,
      resize_pty,
      watch_workspace
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}