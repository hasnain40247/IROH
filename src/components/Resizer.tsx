import React, { useCallback, useRef, useState } from "react";
import { P } from "../theme/theme";


export function Resizer({
  dir,
  onDrag,
}: {
  dir: "h" | "v";
  onDrag: (d: number) => void;
}) {
  const [hot, setHot] = useState(false);
  const last = useRef(0);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      last.current = dir === "h" ? e.clientX : e.clientY;

      const move = (ev: MouseEvent) => {
        const curr = dir === "h" ? ev.clientX : ev.clientY;
        onDrag(curr - last.current);
        last.current = curr;
      };

      const up = () => {
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
      };

      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    },
    [dir, onDrag]
  );

  return (
    <div
      onMouseDown={onMouseDown}
      onMouseEnter={() => setHot(true)}
      onMouseLeave={() => setHot(false)}
      style={{
        flexShrink: 0,
        zIndex: 10,
        background: hot ? P.accent : P.border,
        cursor: dir === "h" ? "col-resize" : "row-resize",
        width: dir === "h" ? 4 : "100%",
        height: dir === "v" ? 4 : "100%",
      }}
    />
  );
}