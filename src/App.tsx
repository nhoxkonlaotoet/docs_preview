import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import EditorPane from "./components/EditorPane";
import PreviewPane from "./components/PreviewPane";
import Toolbar from "./components/Toolbar";
import { DEFAULT_MARKDOWN } from "./lib/defaultMarkdown";
import {
  detectDocumentModeFromFileName,
  downloadDocumentFile,
  normalizedDocumentFileName
} from "./lib/file";
import { extractMermaidBlocks } from "./lib/markdown";
import { renderMermaid } from "./lib/mermaid";
import {
  DocumentMode,
  FileSession,
  MermaidBlock,
  ThemeMode
} from "./types/models";

const MIN_EDITOR_WIDTH = 28;
const MAX_EDITOR_WIDTH = 72;
const MIN_DIAGRAM_ZOOM = 0.5;
const MAX_DIAGRAM_ZOOM = 2;
const DIAGRAM_ZOOM_STEP = 0.1;

function clampDiagramZoom(value: number): number {
  return Math.min(MAX_DIAGRAM_ZOOM, Math.max(MIN_DIAGRAM_ZOOM, value));
}

function formatSavedTimestamp(timestamp: number | null): string {
  if (!timestamp) {
    return "No unsaved changes";
  }

  return `Saved at ${new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(timestamp)}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function App() {
  const [rawMarkdown, setRawMarkdown] = useState(DEFAULT_MARKDOWN);
  const [savedMarkdown, setSavedMarkdown] = useState(DEFAULT_MARKDOWN);
  const [fileSession, setFileSession] = useState<FileSession>({
    handle: null,
    name: null,
    lastSavedAt: null
  });
  const [renderVersion, setRenderVersion] = useState(0);
  const [mermaidBlocksById, setMermaidBlocksById] = useState<
    Record<string, MermaidBlock>
  >({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [documentMode, setDocumentMode] = useState<DocumentMode>("markdown");
  const [diagramZoom, setDiagramZoom] = useState(1);
  const [editorWidth, setEditorWidth] = useState(46);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mermaidCache = useRef<Map<string, { svg?: string; error?: string }>>(
    new Map()
  );

  const fsApiSupported =
    typeof window !== "undefined" &&
    typeof window.showOpenFilePicker === "function";
  const saveAsSupported =
    typeof window !== "undefined" &&
    typeof window.showSaveFilePicker === "function";
  const hasUnsavedChanges = rawMarkdown !== savedMarkdown;

  const saveLabel = useMemo(() => {
    if (fileSession.handle) {
      return "Save";
    }

    if (saveAsSupported) {
      return "Save As";
    }

    return "Download";
  }, [fileSession.handle, saveAsSupported]);

  const statusText = hasUnsavedChanges
    ? "Unsaved changes"
    : formatSavedTimestamp(fileSession.lastSavedAt);
  const canZoomIn = diagramZoom < MAX_DIAGRAM_ZOOM;
  const canZoomOut = diagramZoom > MIN_DIAGRAM_ZOOM;

  const updateDiagramZoom = (delta: number) => {
    setDiagramZoom((previous) =>
      clampDiagramZoom(Number((previous + delta).toFixed(2)))
    );
  };

  const onDiagramWheel = (deltaY: number) => {
    const direction = deltaY < 0 ? 1 : -1;
    updateDiagramZoom(direction * DIAGRAM_ZOOM_STEP);
  };

  useEffect(() => {
    const listener = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const moveListener = (event: PointerEvent) => {
      const nextRatio = (event.clientX / window.innerWidth) * 100;
      const boundedRatio = Math.min(
        MAX_EDITOR_WIDTH,
        Math.max(MIN_EDITOR_WIDTH, nextRatio)
      );
      setEditorWidth(boundedRatio);
    };

    const upListener = () => setIsDragging(false);

    window.addEventListener("pointermove", moveListener);
    window.addEventListener("pointerup", upListener);
    document.body.classList.add("is-resizing");

    return () => {
      window.removeEventListener("pointermove", moveListener);
      window.removeEventListener("pointerup", upListener);
      document.body.classList.remove("is-resizing");
    };
  }, [isDragging]);

  const confirmDiscardChanges = (): boolean => {
    if (!hasUnsavedChanges) {
      return true;
    }

    return window.confirm(
      "You have unsaved changes. Continue and discard current edits?"
    );
  };

  const resetPreviewState = () => {
    setRenderVersion(0);
    setMermaidBlocksById({});
    mermaidCache.current.clear();
  };

  const openFile = async (): Promise<void> => {
    if (!confirmDiscardChanges()) {
      return;
    }

    if (fsApiSupported && window.showOpenFilePicker) {
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          excludeAcceptAllOption: false,
          types: [
            {
              description: "Markdown & Mermaid",
              accept: {
                "text/markdown": [".md", ".markdown"],
                "text/plain": [".mmd", ".mermaid"]
              }
            },
            {
              description: "Markdown",
              accept: { "text/markdown": [".md", ".markdown"] }
            },
            {
              description: "Mermaid",
              accept: { "text/plain": [".mmd", ".mermaid"] }
            }
          ]
        });

        if (!handle) {
          return;
        }

        const file = await handle.getFile();
        const text = await file.text();
        const nextMode = detectDocumentModeFromFileName(file.name);

        setRawMarkdown(text);
        setSavedMarkdown(text);
        setDocumentMode(nextMode);
        setFileSession({
          handle,
          name: file.name,
          lastSavedAt: null
        });
        resetPreviewState();
        if (nextMode === "mermaid") {
          void refreshDiagrams(text, nextMode);
        }
        return;
      } catch (error) {
        if (isAbortError(error)) {
          return;
        }

        console.error(error);
        window.alert("Unable to open file via File System Access API.");
      }
    }

    fileInputRef.current?.click();
  };

  const onFallbackFileSelected = async (
    event: ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const text = await file.text();
    const nextMode = detectDocumentModeFromFileName(file.name);
    setRawMarkdown(text);
    setSavedMarkdown(text);
    setDocumentMode(nextMode);
    setFileSession({
      handle: null,
      name: file.name,
      lastSavedAt: null
    });
    resetPreviewState();
    if (nextMode === "mermaid") {
      void refreshDiagrams(text, nextMode);
    }
  };

  const ensureReadWritePermission = async (
    handle: FileSystemFileHandle
  ): Promise<boolean> => {
    const permissionAwareHandle = handle as FileSystemFileHandle & {
      queryPermission?: (options?: { mode?: "read" | "readwrite" }) => Promise<
        PermissionState
      >;
      requestPermission?: (
        options?: { mode?: "read" | "readwrite" }
      ) => Promise<PermissionState>;
    };

    const queryPermission = permissionAwareHandle.queryPermission?.bind(
      permissionAwareHandle
    );
    const requestPermission = permissionAwareHandle.requestPermission?.bind(
      permissionAwareHandle
    );

    if (!queryPermission || !requestPermission) {
      return true;
    }

    const state = await queryPermission({ mode: "readwrite" });
    if (state === "granted") {
      return true;
    }

    const nextState = await requestPermission({ mode: "readwrite" });
    return nextState === "granted";
  };

  const saveFile = async (): Promise<void> => {
    if (fileSession.handle) {
      try {
        const hasPermission = await ensureReadWritePermission(fileSession.handle);

        if (!hasPermission) {
          window.alert("Write permission was not granted.");
          return;
        }

        const writable = await fileSession.handle.createWritable();
        await writable.write(rawMarkdown);
        await writable.close();

        setSavedMarkdown(rawMarkdown);
        setFileSession((previous) => ({
          ...previous,
          lastSavedAt: Date.now()
        }));
        return;
      } catch (error) {
        console.error(error);
      }
    }

    if (saveAsSupported && window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: normalizedDocumentFileName(
            fileSession.name ??
              (documentMode === "mermaid" ? "diagram.mmd" : "diagram.md"),
            documentMode
          ),
          types: [
            {
              description: "Markdown",
              accept: { "text/markdown": [".md", ".markdown"] }
            },
            {
              description: "Mermaid",
              accept: { "text/plain": [".mmd", ".mermaid"] }
            }
          ]
        });

        const writable = await handle.createWritable();
        await writable.write(rawMarkdown);
        await writable.close();

        setSavedMarkdown(rawMarkdown);
        setFileSession({
          handle,
          name: handle.name,
          lastSavedAt: Date.now()
        });
        return;
      } catch (error) {
        if (isAbortError(error)) {
          return;
        }

        console.error(error);
      }
    }

    const fallbackName = normalizedDocumentFileName(
      fileSession.name ?? (documentMode === "mermaid" ? "diagram.mmd" : "diagram.md"),
      documentMode
    );
    downloadDocumentFile(rawMarkdown, fallbackName, documentMode);
    setSavedMarkdown(rawMarkdown);
    setFileSession((previous) => ({
      ...previous,
      name: fallbackName,
      lastSavedAt: Date.now()
    }));
  };

  const refreshDiagrams = async (
    content: string = rawMarkdown,
    mode: DocumentMode = documentMode
  ): Promise<void> => {
    const blocks = extractMermaidBlocks(content, mode);
    const nextVersion = renderVersion + 1;

    if (blocks.length === 0) {
      setMermaidBlocksById({});
      setRenderVersion(nextVersion);
      return;
    }

    setIsRefreshing(true);

    try {
      const nextMap: Record<string, MermaidBlock> = {};

      for (let index = 0; index < blocks.length; index += 1) {
        const block = blocks[index];
        const cacheKey = `${theme}:${block.hash}`;
        let cached = mermaidCache.current.get(cacheKey);

        if (!cached) {
          cached = await renderMermaid(
            block.source,
            `mermaid-render-${nextVersion}-${index}-${block.hash}`,
            theme
          );
          mermaidCache.current.set(cacheKey, cached);
        }

        nextMap[block.id] = {
          ...block,
          renderedSvg: cached.svg,
          error: cached.error
        };
      }

      setMermaidBlocksById(nextMap);
      setRenderVersion(nextVersion);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className={clsx("app-shell", theme === "dark" && "theme-dark")}>
      <Toolbar
        fileName={
          fileSession.name ??
          (documentMode === "mermaid" ? "Untitled.mmd" : "Untitled.md")
        }
        statusText={statusText}
        fsApiSupported={fsApiSupported}
        saveLabel={saveLabel}
        isRefreshing={isRefreshing}
        theme={theme}
        diagramZoom={diagramZoom}
        canZoomIn={canZoomIn}
        canZoomOut={canZoomOut}
        onOpen={() => void openFile()}
        onSave={() => void saveFile()}
        onRefreshDiagrams={() => void refreshDiagrams()}
        onToggleTheme={() =>
          setTheme((previous) => (previous === "light" ? "dark" : "light"))
        }
        onZoomIn={() =>
          updateDiagramZoom(DIAGRAM_ZOOM_STEP)
        }
        onZoomOut={() =>
          updateDiagramZoom(-DIAGRAM_ZOOM_STEP)
        }
        onResetZoom={() => setDiagramZoom(1)}
      />

      <main className="workspace">
        <section className="pane editor-pane" style={{ flexBasis: `${editorWidth}%` }}>
          <EditorPane markdown={rawMarkdown} onChange={setRawMarkdown} />
        </section>

        <button
          type="button"
          className={clsx("pane-divider", isDragging && "is-dragging")}
          aria-label="Resize panes"
          onPointerDown={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
        />

        <section className="pane preview-pane">
          <PreviewPane
            markdown={rawMarkdown}
            documentMode={documentMode}
            renderVersion={renderVersion}
            diagramZoom={diagramZoom}
            onDiagramWheel={onDiagramWheel}
            mermaidBlocksById={mermaidBlocksById}
          />
        </section>
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.mmd,.mermaid,text/markdown,text/plain"
        className="sr-only"
        onChange={(event) => {
          void onFallbackFileSelected(event);
        }}
      />
    </div>
  );
}

export default App;
