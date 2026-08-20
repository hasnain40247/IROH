import { useEffect, useRef } from "react";
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import { WebglAddon } from "xterm-addon-webgl";
import "xterm/css/xterm.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useTheme } from "../theme/ThemeContext";
import { VscTerminal } from "react-icons/vsc";

export function Term({
  workspacePath,
  collapsed,
  onToggle,
}: {
  workspacePath: string | null;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const P = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    if (!workspacePath) return;

    const term = new Terminal({
      fontFamily: '"JetBrainsMono Nerd Font", "JetBrains Mono", Menlo, "SF Mono", monospace',
      fontSize: 13,
      lineHeight: 1.0,
      letterSpacing: 0,
      cursorBlink: true,
      cursorStyle: "block",
      scrollback: 5000,
      allowProposedApi: true,
      allowTransparency: false,
      windowsMode: false,
      theme: {
        background: P.bg,
        foreground: P.text,
        cursor: P.accent,
        cursorAccent: P.bg,
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    fitAddonRef.current = fitAddon;

    term.open(ref.current);
    termRef.current = term;

    try {
      const webgl = new WebglAddon();
      webgl.onContextLoss(() => webgl.dispose());
      term.loadAddon(webgl);
    } catch {
      // WebGL unavailable — falls back to canvas/DOM renderer
    }

    fitAddon.fit();

    invoke("init_pty", {
      cwd: workspacePath,
      rows: term.rows,
      cols: term.cols,
    });

    const ro = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        invoke("resize_pty", { rows: term.rows, cols: term.cols });
      } catch {}
    });
    ro.observe(ref.current);

    const unlistenPromise = listen("pty-output", (event) => {
      term.write(String(event.payload));
    });

    term.onData((data) => {
      invoke("write_pty", { input: data });
    });

    return () => {
      ro.disconnect();
      term.dispose();
      unlistenPromise.then((f) => f());
    };
  }, [workspacePath]);

  useEffect(() => {
    if (!collapsed && fitAddonRef.current && termRef.current) {
      setTimeout(() => {
        fitAddonRef.current?.fit();
        if (termRef.current) {
          invoke("resize_pty", {
            rows: termRef.current.rows,
            cols: termRef.current.cols,
          });
        }
      }, 20);
    }
  }, [collapsed]);

  useEffect(() => {
    if (!termRef.current) return;
    termRef.current.options.theme = {
      background: P.bg,
      foreground: P.text,
      cursor: P.accent,
      cursorAccent: P.bg,
    };
  }, [P.bg, P.text, P.accent]);

  function clearTerminal() {
    invoke("write_pty", { input: "clear\r" });
  }

  return (
    <div style={{ height: "100%", width: "100%", display: "flex", flexDirection: "column", background: P.bg, transition: "background 0.2s" }}>
      <div style={{
        height: 28,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 10px",
        background: P.panel,
        borderBottom: `1px solid ${P.border}`,
        fontSize: 11,
        color: P.muted,
        flexShrink: 0,
      }}>
        <button
          onClick={onToggle}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 5,
            padding: "2px 10px",
            borderRadius: 20,
            border: `1px solid ${collapsed ? P.border : P.accent}`,
            background: collapsed ? "transparent" : `${P.accent}18`,
            color: collapsed ? P.muted : P.accent,
            fontSize: 11,
            cursor: "pointer",
            fontFamily: "inherit",
            transition: "all 0.15s",
          }}
        >
          <VscTerminal size={11} />
          Terminal
        </button>

        {!collapsed && (
          <button
            onClick={clearTerminal}
            style={{
              background: "transparent",
              border: `1px solid ${P.border}`,
              color: P.muted,
              fontSize: 11,
              padding: "2px 8px",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            clear
          </button>
        )}
      </div>

      <div
        ref={ref}
        style={{
          flex: 1,
          width: "100%",
          minHeight: 0,
          overflow: "hidden",
          display: collapsed ? "none" : "flex",
          background: P.bg,
        }}
      />
    </div>
  );
}