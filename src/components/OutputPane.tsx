
import { useEffect, useRef } from "react";
import { OutputLine } from "../types/types";
import { P } from "../theme/theme";
import { VscTerminal } from "react-icons/vsc";

export function OutputPane({ lines, onClear }: { lines: OutputLine[]; onClear: () => void }) {
    const endRef = useRef<HTMLDivElement>(null);
    useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [lines]);
    const color = (k: OutputLine["kind"]) =>
      ({ stdout: P.text, stderr: P.red, info: P.muted, success: P.green }[k]);
  
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", background: P.bg }}>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "4px 14px", borderBottom: `1px solid ${P.border}`,
          background: P.panel, flexShrink: 0,
        }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: P.muted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
            <VscTerminal size={13} /> Output
          </span>
          <button onClick={onClear} style={{
            background: "none", border: `1px solid ${P.border}`, borderRadius: 4,
            color: P.muted, fontSize: 10.5, padding: "1px 8px", cursor: "pointer", fontFamily: "monospace",
          }}>clear</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 16px", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.7 }}>
          {lines.length === 0
            ? <span style={{ color: P.muted }}>Run your code to see output…</span>
            : lines.map((l, i) => (
              <div key={i} style={{ display: "flex", gap: 14, color: color(l.kind) }}>
                <span style={{ color: P.muted, minWidth: 60, userSelect: "none", flexShrink: 0 }}>{l.ts}</span>
                <span style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{l.text}</span>
              </div>
            ))}
          <div ref={endRef} />
        </div>
      </div>
    );
  }
  
  // ─── Activity bar button ──────────────────────────────────────────────────────