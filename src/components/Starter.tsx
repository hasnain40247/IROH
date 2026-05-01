import { P } from "../theme/theme";

type PlanPageProps = {
  onOpenFolder: () => Promise<void> | void;
};

export default function Starter({ onOpenFolder }: PlanPageProps) {
  return (
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: P.bg,
        color: P.text,
        fontFamily: "'JetBrains Mono', monospace",
      }}
    >
      {/* arrow + title row */}
      <div style={{ display: "flex", alignItems: "flex-end", marginBottom: 8 }}>
       
        <div style={{ fontSize: 20, color: P.accent, fontWeight: 600 }}>
          Iroh Workspace
        </div>
      </div>

      <div
        style={{
          fontSize: 12,
          color: P.muted,
          marginBottom: 18,
          textAlign: "center",
          maxWidth: 320,
          lineHeight: 1.5,
        }}
      >
        No folder is open. Select a project directory to load your workspace.
      </div>

      <button
        onClick={async () => {
          try {
            await onOpenFolder();
          } catch (e) {
            console.error("Failed to open folder:", e);
          }
        }}
        style={{
          padding: "10px 14px",
          borderRadius: 8,
          border: `1px solid ${P.border}`,
          background: P.accent,
          color: "#fff",
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: 12,
          boxShadow: `0 2px 10px ${P.accent}33`,
          transition: "transform 0.1s ease, opacity 0.1s ease",
        }}
        onMouseDown={e => (e.currentTarget.style.transform = "scale(0.98)")}
        onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
        onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
      >
        Open Folder
      </button>
    </div>
  );
}