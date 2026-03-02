import { ThemeMode } from "../types/models";

type ToolbarProps = {
  fileName: string;
  statusText: string;
  fsApiSupported: boolean;
  saveLabel: string;
  isRefreshing: boolean;
  theme: ThemeMode;
  diagramZoom: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onOpen: () => void;
  onSave: () => void;
  onRefreshDiagrams: () => void;
  onToggleTheme: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
};

function Toolbar({
  fileName,
  statusText,
  fsApiSupported,
  saveLabel,
  isRefreshing,
  theme,
  diagramZoom,
  canZoomIn,
  canZoomOut,
  onOpen,
  onSave,
  onRefreshDiagrams,
  onToggleTheme,
  onZoomIn,
  onZoomOut,
  onResetZoom
}: ToolbarProps) {
  const zoomPercent = Math.round(diagramZoom * 100);

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <h1>MD Mermaid Preview</h1>
        <p className="toolbar-subtitle">{fileName}</p>
      </div>

      <div className="toolbar-actions">
        <button type="button" className="btn btn-secondary" onClick={onOpen}>
          Open file
        </button>
        <button type="button" className="btn btn-secondary" onClick={onSave}>
          {saveLabel}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onRefreshDiagrams}
          disabled={isRefreshing}
        >
          {isRefreshing ? "Refreshing..." : "Refresh Diagram"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onToggleTheme}
        >
          {theme === "light" ? "Dark Mode" : "Light Mode"}
        </button>
        <div className="zoom-group">
          <button
            type="button"
            className="btn btn-secondary btn-zoom"
            onClick={onZoomOut}
            disabled={!canZoomOut}
            aria-label="Zoom out diagram"
          >
            -
          </button>
          <button
            type="button"
            className="btn btn-secondary zoom-value"
            onClick={onResetZoom}
            aria-label="Reset diagram zoom"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-zoom"
            onClick={onZoomIn}
            disabled={!canZoomIn}
            aria-label="Zoom in diagram"
          >
            +
          </button>
        </div>
      </div>

      <div className="toolbar-meta">
        <span className="status-dot" aria-hidden />
        <span>{statusText}</span>
        <span className="badge">{fsApiSupported ? "FS API" : "Fallback I/O"}</span>
      </div>
    </header>
  );
}

export default Toolbar;
