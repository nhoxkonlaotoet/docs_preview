import mermaid from "mermaid";
import { ThemeMode } from "../types/models";

export async function renderMermaid(
  source: string,
  id: string,
  theme: ThemeMode
): Promise<{ svg?: string; error?: string }> {
  try {
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === "dark" ? "dark" : "default",
      securityLevel: "loose"
    });

    const { svg } = await mermaid.render(id, source);
    return { svg };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown Mermaid error"
    };
  }
}
