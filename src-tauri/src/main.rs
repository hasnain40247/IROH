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
}

impl PtyState {
  fn new() -> Self {
    Self {
      writer: Mutex::new(None),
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
  cwd: String
) -> Result<(), String> {
  
  let pty_system = native_pty_system();

  let pair = pty_system
    .openpty(PtySize {
      rows: 24,
      cols: 80,
      pixel_width: 0,
      pixel_height: 0,
    })
    .map_err(|e| e.to_string())?;


    let mut cmd = CommandBuilder::new(
      if cfg!(target_os = "windows") { "cmd.exe" } else { "/bin/zsh" }
    );
    
    cmd.cwd(&cwd);

  pair
    .slave
    .spawn_command(cmd)
    .map_err(|e| e.to_string())?;

  let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
  let writer = pair.master.take_writer().map_err(|e| e.to_string())?;

  state.writer.lock().unwrap().replace(writer);

  let app_clone = app.clone();

  std::thread::spawn(move || {
    let mut buf = [0u8; 1024];

    loop {
      match reader.read(&mut buf) {
        Ok(n) if n > 0 => {
          let output = String::from_utf8_lossy(&buf[..n]).to_string();
          let _ = app_clone.emit("pty-output", output);
        }
        _ => break,
      }
    }
  });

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
        let (tx, rx) = std::sync::mpsc::channel();
        let mut watcher = recommended_watcher(tx).unwrap();
        watcher.watch(std::path::Path::new(&path), RecursiveMode::Recursive).unwrap();

        for _ in rx {
            app.emit("workspace-changed", ()).unwrap();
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
      init_pty,
      write_pty,
      watch_workspace
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}