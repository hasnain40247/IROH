export interface FileNode {
    name: string;
    type: "file" | "folder";
    children?: FileNode[];
    language?: string;
    content?: string;
    path?: string;

  }
  
  export interface Tab {
  id: string;
  name: string;
  language: string;
  content: string;
  dirty: boolean;
  filePath?: string;
};
  
  export interface OutputLine {
    kind: "stdout" | "stderr" | "info" | "success";
    text: string;
    ts: string;
  }