
import { useState } from "react";
import { useTheme } from "../theme/ThemeContext";
import { FileNode } from "../types/types";
import { VscChevronDown, VscChevronRight, VscFolder, VscFolderOpened } from "react-icons/vsc";
import { FileTypeIcon } from "./FileTypeIcon";

export function FileTree({ nodes, depth = 0, onOpen }: { nodes: FileNode[]; depth?: number; onOpen: (n: FileNode) => void }) {
    const P = useTheme();
    const [open, setOpen] = useState<Record<string, boolean>>({ src: true });
    return (
      <div>
        {nodes.map(node => (
          <div key={node.name}>
            <div
              onClick={() => node.type === "folder"
                ? setOpen(p => ({ ...p, [node.name]: !p[node.name] }))
                : onOpen(node)}
              style={{
                display: "flex", alignItems: "center", gap: 5,
                padding: `3px 8px 3px ${10 + depth * 14}px`,
                cursor: "pointer", borderRadius: 5, fontSize: 12.5,
                fontFamily: "'JetBrains Mono', monospace",
                color: P.text, transition: "background 0.1s",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = P.hover)}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            >
              {node.type === "folder" ? (
                <>
                  <span style={{ color: P.muted, display: "flex", alignItems: "center" }}>
                    {open[node.name]
                      ? <VscChevronDown size={12} />
                      : <VscChevronRight size={12} />}
                  </span>
                  <span style={{ display: "flex", alignItems: "center" }}>
                    {open[node.name]
                      ? <VscFolderOpened size={14} color={P.yellow} />
                      : <VscFolder size={14} color={P.yellow} />}
                  </span>
                </>
              ) : (
                <span style={{ display: "flex", alignItems: "center", marginLeft: 12 }}>
                  <FileTypeIcon name={node.name} size={14} />
                </span>
              )}
              <span style={{ color: node.type === "folder" ? P.text : P.text }}>
                {node.name}
              </span>
            </div>
            {node.type === "folder" && open[node.name] && node.children && (
              <FileTree nodes={node.children} depth={depth + 1} onOpen={onOpen} />
            )}
          </div>
        ))}
      </div>
    );
  }