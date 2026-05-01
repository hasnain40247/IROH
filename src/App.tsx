import { useState, useRef, useCallback, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { FileNode, OutputLine, Tab } from "./types/types";
import { nowStr } from "./utils/time";
import { VscCircleFilled, VscClose, VscFiles, VscLoading, VscPlay, VscTerminal } from "react-icons/vsc";
import { FileTypeIcon } from "./components/FileTypeIcon";
import { Resizer } from "./components/Resizer";
import { FileTree } from "./components/FileTree";
import { ActBtn } from "./components/ActBtn";
import { P } from "./theme/theme";
import { OutputPane } from "./components/OutputPane";
import Starter from "./components/Starter";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import irohIcon from "./assets/icon.png"
import { listen } from "@tauri-apps/api/event";
import { Term } from "./components/Term";


const SIDEBAR_MIN = 120, SIDEBAR_MAX = 480;
const OUTPUT_MIN  = 28,  OUTPUT_MAX  = 500;

export default function App() {
  const [hasWorkspace, setHasWorkspace] = useState(false);
  const [tabs, setTabs] = useState<Tab[]>([]);
const [activeTab, setActiveTab] = useState<string | null>(null);


  const [output, setOutput]         = useState<OutputLine[]>([]);
  const [running, setRunning]       = useState(false);
  const [rightPanel, setRightPanel] = useState<"explorer" | null>("explorer");
  const [rightW, setRightW]         = useState(220);
  const [termCollapsed, setTermCollapsed] = useState(false);

  const [outputH, setOutputH]       = useState(180);
  const [workspacePath, setWorkspacePath] = useState<string | null>(null);
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  
  

  const prevRW = useRef(220);
  const prevOH = useRef(180);

  const currentTab = tabs.find(t => t.id === activeTab) ?? null;

  const onRightDrag  = useCallback((d: number) => {
    setRightW(w => Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, w - d)));
  }, []);

  const onOutputDrag = useCallback((d: number) => {
    setOutputH(h => Math.min(OUTPUT_MAX, Math.max(OUTPUT_MIN, h - d)));
  }, []);

  function toggleRight(panel: "explorer") {
    if (rightPanel === panel) {
      prevRW.current = rightW;
      setRightPanel(null);
    } else {
      setRightPanel(panel);
      setRightW(prevRW.current);
    }
  }




  async function saveFile() {
    if (!workspacePath || !currentTab) return;
  
    // const filePath = `${workspacePath}/${currentTab.name}`;
  
    await invoke("save_file", {
      filePath: currentTab.filePath,
      code: currentTab.content,
    });
  
    setTabs(p =>
      p.map(t =>
        t.id === currentTab.id ? { ...t, dirty: false } : t
      )
    );
  }

  async function openFile(node: FileNode) {
    const ex = tabs.find(t => t.filePath === node.path);
  
    if (ex) {
      setActiveTab(ex.id);
      return;
    }
  
    const id = Math.random().toString(36).slice(2);
  
    const content = await invoke<string>("read_file", {
      filePath: node.path,
    });
    const isIroh = node.name.endsWith(".iroh");

  
    setTabs(p => [
      ...p,
      {
        id,
        name: node.name,
        language: isIroh ? "iroh" : "plaintext",
        content,
        dirty: false,
        filePath: node.path,
      },
    ]);
  
    setActiveTab(id);
  }


useEffect(() => {
  const unlisten = listen("terminal-output", (event) => {
    setOutput(p => [
      ...p,
      { kind: "stdout", text: String(event.payload), ts: nowStr() }
    ]);
  });

  return () => {
    unlisten.then(f => f());
  };
}, []);

useEffect(() => {
  invoke("init_shell");
}, []);


useEffect(() => {
  if (!workspacePath) return;

  invoke("watch_workspace", { path: workspacePath });

  const unlisten = listen("workspace-changed", async () => {
    const tree = await invoke<FileNode>("read_workspace", { path: workspacePath });
    setFileTree(tree);
  });

  return () => {
    unlisten.then(f => f());
    invoke("unwatch_workspace");
  };
}, [workspacePath]);


  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const isSave = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s";
      if (isSave) {
        e.preventDefault();
        saveFile();
      }
    }
  
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentTab, workspacePath]);

  function closeTab(id: string, e: React.MouseEvent) {
    e.stopPropagation();
  
    const idx = tabs.findIndex(t => t.id === id);
    const next = tabs.filter(t => t.id !== id);
  
    setTabs(next);
  
    if (id === activeTab) {
      setActiveTab(next.length > 0 ? next[Math.max(0, idx - 1)].id : null);
    }
  }


  async function runCode() {
    if (running || !currentTab) return;
  
    setRunning(true);
  
    const cmd = `java -cp /Users/hasnainsikora/Projects/interpreter/src com.interpreter.iroh.Iroh "${currentTab.filePath}"\r`;
  
    await invoke("write_pty", {
      input: cmd,
    });
  
    setRunning(false);
  }
  
  async function handleOpenFolder() {
    console.log("clicked");
  
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });
  
      console.log("raw selected:", selected);
  
      if (!selected) return;
  
      const path = Array.isArray(selected) ? selected[0] : selected;
  
      console.log("workspace path:", path);
  
      setWorkspacePath(path as string);
      setHasWorkspace(true);
      const tree = await invoke<FileNode>("read_workspace", {
        path,
      });
      console.log("file tree:", tree);
      setFileTree(tree);
    } catch (e) {
      console.error("dialog failed:", e);
    }
  }

  function beforeMount(monaco: any) {
    monaco.languages.register({ id: "iroh" });
    monaco.languages.setMonarchTokensProvider("iroh", {
      tokenizer: {
        root: [
          // keywords (added fun)
          [/\b(var|class|init|return|if|else|while|print|fn|fun)\b/, "keyword"],
    
          // built-in types / structures
          [/\b(Map|Queue|LinkedList|Node)\b/, "type"],
    
          // booleans / nil
          [/\b(true|false|nil)\b/, "constant"],
    
          // strings
          [/"([^"\\]|\\.)*"/, "string"],
          [/'([^'\\]|\\.)*'/, "string"],
    
          // numbers
          [/\b\d+(\.\d+)?\b/, "number"],
    
          // comments
          [/\/\/.*$/, "comment"],
          [/#.*$/, "comment"],
    
          // operators
          [/[+\-*/=<>!]+/, "operator"],
        ],
      },
    });
    monaco.editor.defineTheme("warm-light", {
      base: "vs",
      inherit: true,
      rules: [
        { token: "keyword", foreground: "c07a3a", fontStyle: "bold" },
        { token: "string", foreground: "5a9e6f" },
        { token: "number", foreground: "7a6aaa" },
        { token: "comment", foreground: "9a8a78", fontStyle: "italic" },
      ],
      colors: {
        "editor.background": "#f8fbf9",
        "editor.foreground": P.text,
        "editor.lineHighlightBackground": P.hover,
        "editorLineNumber.foreground": P.actIcon,
        "editorLineNumber.activeForeground": P.accent,
      },
    });
  }


  if (!workspacePath) {
    return (
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        display: "flex", flexDirection: "column",
        background: P.bg, color: P.text, overflow: "hidden",
        fontFamily: "'JetBrains Mono', monospace",
      }}>
     <Starter onOpenFolder={handleOpenFolder} /></div>
    );
  }
  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      display: "flex", flexDirection: "column",
      background: P.bg, color: P.text, overflow: "hidden",
      fontFamily: "'JetBrains Mono', monospace",
    }}>

   
      {/* ── Tab bar ── */}
      <div style={{
        display: "flex", alignItems: "flex-end",
        background: P.panel, borderBottom: `1px solid ${P.border}`,
        overflowX: "auto", flexShrink: 0, height: 36, scrollbarWidth: "none",
      }}>
        {tabs.map(tab => {
          const active = tab.id === activeTab;
          return (
            <div key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "0 10px 0 12px", height: "100%",
              background: active ? P.bg : "transparent",
              borderRight: `1px solid ${P.border}`,
              borderBottom: active ? `3px solid ${P.accent}` : "2px solid transparent",
              cursor: "pointer", fontSize: 12,
              color: active ? P.text : P.muted,
              whiteSpace: "nowrap", userSelect: "none", flexShrink: 0,
              transition: "background 0.1s",
            }}>
              <FileTypeIcon name={tab.name} size={13} />
              {tab.name}
              {tab.dirty && <VscCircleFilled size={7} color={P.pink} />}
              <span
                onClick={e => closeTab(tab.id, e)}
                style={{ display: "flex", alignItems: "center", marginLeft: 1, color: P.muted, cursor: "pointer", borderRadius: 3, padding: 1 }}
                onMouseEnter={e => (e.currentTarget.style.color = P.red)}
                onMouseLeave={e => (e.currentTarget.style.color = P.muted)}
              >
                <VscClose size={13} />
              </span>
            </div>
          );
        })}
        <div style={{ flex: 1 }} />

{/* Iroh theme toggle */}
<button
  onClick={() => {}}
  title="Toggle theme"
  style={{
    width: 28,
    height: 28,
    marginRight: 2,
    borderRadius: 6,
    border: "none",
    background: "transparent",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.75,
    transition: "opacity 0.15s",
  }}
  onMouseEnter={e => (e.currentTarget.style.opacity = "1")}
  onMouseLeave={e => (e.currentTarget.style.opacity = "0.75")}
>
  <img
        src={irohIcon}
        width={14}
        height={14}
        style={{ flexShrink: 0 }}
      />
  
</button>

{/* Run button */}
<button
  onClick={runCode}
  disabled={running}
  title="Run"
  style={{
    width: 52,
    height: 25,
    marginRight: 6,
    marginTop:4,
    marginBottom:4,
    borderRadius: "20px",
    border: "none",
    background: running ? P.border : P.accent,
    color: "#fff",
    cursor: running ? "not-allowed" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  }}
>
  {running ? (
    <VscLoading size={14} style={{ animation: "spin 1s linear infinite" }} />
  ) : (
    <VscPlay size={14} />
  )}
</button>
      </div>

      {/* ── Body row ── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* Editor + bottom output */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ flex: 1, overflow: "hidden" }}>
            {currentTab ? (
              <Editor
                height="100%" width="100%"
                theme="warm-light"
                language={currentTab.language}
                value={currentTab.content}
                onChange={v => setTabs(p => p.map(t => t.id === activeTab ? { ...t, content: v ?? "", dirty: true } : t))}
                beforeMount={beforeMount}
                options={{
                  minimap: { enabled: true },
                  fontSize: 13.5, lineHeight: 22,
                  scrollBeyondLastLine: false, automaticLayout: true,
                  fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                  fontLigatures: true, renderLineHighlight: "gutter",
                  cursorBlinking: "smooth", smoothScrolling: true,
                  padding: { top: 12 },
                }}
              />
            ) : (
              <div style={{ display: "flex", flexDirection:"column",alignItems: "center", justifyContent: "center", height: "100%", color: P.muted, fontSize: 13 }}>
          <svg width="120" height="70" viewBox="0 0 160 80" style={{ marginRight: -8, marginBottom: 4 }}>
  <defs>
    <marker
      id="comic-arrow"
      viewBox="0 0 14 14"
      refX="7" refY="7"
      markerWidth="7" markerHeight="7"
      orient="auto-start-reverse"
    >
      <path
        d="M2 2 L12 7 L2 12"
        fill="none"
        stroke="#4a7c6f"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </marker>
  </defs>
  <path
    d="M 30 70 C 20 20, 80 5, 135 15"
    fill="none"
    stroke="#4a7c6f"
    strokeOpacity={0.15}
    strokeWidth={7}
    strokeLinecap="round"
  />
  <path
    d="M 30 70 C 20 20, 80 5, 135 15"
    fill="none"
    stroke="#4a7c6f"
    strokeWidth={3}
    strokeLinecap="round"
    markerEnd="url(#comic-arrow)"
  />
</svg>

              <h4>Open a file to start editing</h4>
              </div>
            )}
          </div>

          <>
  <Resizer dir="v" onDrag={onOutputDrag} />
  <div style={{
    height: termCollapsed ? 28 : outputH,  // snap to just the bar height
    flexShrink: 0,
    overflow: "hidden",
    transition: "height 0.15s ease",
  }}>
    <Term
      workspacePath={workspacePath}
      collapsed={termCollapsed}
      onToggle={() => setTermCollapsed(c => !c)}
    />
  </div>
</>
        </div>

        {/* Right: explorer panel + activity bar */}
        <div style={{ display: "flex", flexShrink: 0 }}>
          {rightPanel === "explorer" && (
            <>
              <Resizer dir="h" onDrag={onRightDrag} />
              <div style={{
                width: rightW, background: P.sidebar,
                borderLeft: `1px solid ${P.border}`,
                display: "flex", flexDirection: "column", overflow: "hidden",
              }}>
                <div style={{
                  padding: "7px 14px 5px", fontSize: 10,
                  letterSpacing: "0.1em", textTransform: "uppercase",
                  color: P.muted, borderBottom: `1px solid ${P.border}`, flexShrink: 0,
                  display: "flex", alignItems: "center", gap: 6,
                }}>
                  <VscFiles size={12} /> Explorer
                </div>
                <div style={{ flex: 1, overflowY: "auto", padding: "5px 0" }}>
                  {/* <FileTree nodes={MOCK_FS} onOpen={openFile} /> */}
                  {fileTree && (
  <FileTree nodes={fileTree.children ?? []} onOpen={openFile} />
)}
                </div>
              </div>
            </>
          )}

          {/* Activity bar */}
          <div style={{
            width: 44, flexShrink: 0, background: P.actBar,
            borderLeft: `1px solid ${P.border}`,
            display: "flex", flexDirection: "column",
            alignItems: "center", padding: "8px 0", gap: 4,
          }}>
            <ActBtn
              icon={<VscFiles size={18} />}
              label="Explorer"
              active={rightPanel === "explorer"}
              onClick={() => toggleRight("explorer")}
            />
            <div style={{ flex: 1 }} />
            {/* <ActBtn
              icon={<VscTerminal size={18} />}
              label="Output"
              active={showOutput}
              onClick={toggleOutput}
            /> */}
          </div>
        </div>
      </div>

      {/* ── Status bar ── */}
      <div style={{
        display: "flex", alignItems: "center", gap: 16,
        height: 22, padding: "0 14px",
        background: P.panel, borderTop: `1px solid ${P.border}`,
        fontSize: 10.5, color: P.muted, flexShrink: 0,
      }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4, color: P.green }}>
          <VscCircleFilled size={8} /> Ready
        </span>
        <span>{currentTab?.name ?? "—"}</span>
        <div style={{ flex: 1 }} />
        <span>{currentTab?.language ?? "—"}</span>
        <span>UTF-8</span>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${P.border}; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: ${P.muted}; }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}