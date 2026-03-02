import { DocumentMode } from "../types/models";

function ensureExtension(name: string, mode: DocumentMode): string {
  const extension = mode === "mermaid" ? ".mmd" : ".md";
  return name.toLowerCase().endsWith(extension) ? name : `${name}${extension}`;
}

export function normalizedDocumentFileName(
  name: string,
  mode: DocumentMode
): string {
  const sanitized = name.trim().replace(/[\\/:*?"<>|]/g, "-");
  const fallback = mode === "mermaid" ? "diagram.mmd" : "diagram.md";
  return ensureExtension(sanitized.length > 0 ? sanitized : fallback, mode);
}

export function detectDocumentModeFromFileName(fileName: string): DocumentMode {
  const lowered = fileName.trim().toLowerCase();
  if (lowered.endsWith(".mmd") || lowered.endsWith(".mermaid")) {
    return "mermaid";
  }

  return "markdown";
}

export function mimeTypeForDocumentMode(mode: DocumentMode): string {
  return mode === "mermaid"
    ? "text/plain;charset=utf-8"
    : "text/markdown;charset=utf-8";
}

export function downloadDocumentFile(
  content: string,
  fileName: string,
  mode: DocumentMode
): void {
  const safeName = normalizedDocumentFileName(fileName, mode);
  const blob = new Blob([content], { type: mimeTypeForDocumentMode(mode) });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = safeName;
  document.body.append(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}
