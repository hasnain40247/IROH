import { VscFile, VscPython, VscJson, VscMarkdown } from "react-icons/vsc";
import { SiRust, SiToml } from "react-icons/si";
import { TbBrandTypescript, TbBrandJavascript, TbBrandCss3, TbBrandHtml5 } from "react-icons/tb";
import { useTheme } from "../theme/ThemeContext";
import irohIcon from "../assets/icon.png";

export function FileTypeIcon({ name, size = 13 }: { name: string; size?: number }) {
  const P = useTheme();
  const ext = name.split(".").pop() ?? "";
  const style = { flexShrink: 0 };

  if (ext === "py") return <VscPython size={size} color="#4a90d9" style={style} />;
  if (ext === "ts" || ext === "tsx") return <TbBrandTypescript size={size} color="#3178c6" style={style} />;
  if (ext === "js" || ext === "jsx") return <TbBrandJavascript size={size} color="#f0b429" style={style} />;
  if (ext === "rs") return <SiRust size={size} color="#ce412b" style={style} />;
  if (ext === "toml") return <SiToml size={size} color="#9c7a3a" style={style} />;
  if (ext === "json") return <VscJson size={size} color="#c09a30" style={style} />;
  if (ext === "md") return <VscMarkdown size={size} color="#6a8faf" style={style} />;
  if (ext === "css") return <TbBrandCss3 size={size} color="#2965f1" style={style} />;
  if (ext === "html") return <TbBrandHtml5 size={size} color="#e34c26" style={style} />;
  if (ext === "iroh") {
    return (
      <img
        src={irohIcon}
        width={size}
        height={size}
        style={{ flexShrink: 0, filter: P.isDark ? "invert(1) brightness(0.85)" : "none" }}
      />
    );
  }

  return <VscFile size={size} color={P.muted} style={style} />;
}