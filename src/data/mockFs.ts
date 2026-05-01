import { FileNode } from "../types/types";

export const MOCK_FS: FileNode[] = [
  {
    name: "src",
    type: "folder",
    children: [
      { name: "main.py", type: "file", language: "python", content: `print("Hello, Iroh!")` },
      { name: "utils.py", type: "file", language: "python", content: `def greet(name):\n    return f"Hello, {name}!"` },
      { name: "config.toml", type: "file", language: "ini", content: `[app]\nname = "iroh-ide"` },
    ],
  },
];