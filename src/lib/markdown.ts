import { hashText } from "./hash";
import { DocumentMode, MermaidBlock } from "../types/models";

const MERMAID_BLOCK_REGEX = /```mermaid[ \t]*\r?\n([\s\S]*?)```/gi;

function normalizeMermaidSource(source: string): string {
  return source.replace(/\r\n/g, "\n").replace(/\s+$/, "");
}

export function extractMermaidBlocks(
  content: string,
  mode: DocumentMode
): MermaidBlock[] {
  if (mode === "mermaid") {
    const source = normalizeMermaidSource(content);
    if (source.length === 0) {
      return [];
    }

    const hash = hashText(source);
    return [
      {
        id: `mermaid-0-${hash}`,
        source,
        hash
      }
    ];
  }

  const blocks: MermaidBlock[] = [];
  let match: RegExpExecArray | null = null;
  let blockIndex = 0;

  while ((match = MERMAID_BLOCK_REGEX.exec(content)) !== null) {
    const source = normalizeMermaidSource(match[1]);
    const hash = hashText(source);

    blocks.push({
      id: `mermaid-${blockIndex}-${hash}`,
      source,
      hash
    });

    blockIndex += 1;
  }

  return blocks;
}
