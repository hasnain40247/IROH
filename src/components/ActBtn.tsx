import { useState } from "react";
import { useTheme } from "../theme/ThemeContext";


export function ActBtn({ icon, label, active, onClick }: {
    icon: React.ReactNode; label: string; active: boolean; onClick: () => void;
  }) {
    const P = useTheme();
    const [hot, setHot] = useState(false);
    return (
      <button
        onClick={onClick} title={label}
        onMouseEnter={() => setHot(true)} onMouseLeave={() => setHot(false)}
        style={{
          width: 36, height: 36, border: "none", borderRadius: 8,
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", transition: "all 0.15s",
          background: active ? P.accent : hot ? P.hover : "transparent",
          color: active ? "#fff" : hot ? P.text : P.actIcon,
          boxShadow: active ? `0 2px 8px ${P.accent}66` : "none",
          transform: active ? "scale(1.05)" : "scale(1)",
        }}
      >
        {icon}
      </button>
    );
  }