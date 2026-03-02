export type ThemeMode = "light" | "dark";
export type DocumentMode = "markdown" | "mermaid";

export type MermaidBlock = {
  id: string;
  source: string;
  hash: string;
  renderedSvg?: string;
  error?: string;
};

export type FileSession = {
  handle: FileSystemFileHandle | null;
  name: string | null;
  lastSavedAt: number | null;
};
