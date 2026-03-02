import { CSSProperties, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { extractMermaidBlocks } from "../lib/markdown";
import { DocumentMode, MermaidBlock } from "../types/models";

type MermaidViewportProps = {
  svg: string;
  mermaidZoomStyle: CSSProperties;
  onDiagramWheel: (deltaY: number) => void;
};

type PanState = {
  pointerId: number;
  startX: number;
  startY: number;
  scrollLeft: number;
  scrollTop: number;
};

function MermaidViewport({
  svg,
  mermaidZoomStyle,
  onDiagramWheel
}: MermaidViewportProps) {
  const [isPanning, setIsPanning] = useState(false);
  const panStateRef = useRef<PanState | null>(null);

  const stopPanning = (event: React.PointerEvent<HTMLDivElement>) => {
    const panState = panStateRef.current;
    if (!panState || panState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    panStateRef.current = null;
    setIsPanning(false);
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey) {
      return;
    }

    event.preventDefault();
    onDiagramWheel(event.deltaY);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    panStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: event.currentTarget.scrollLeft,
      scrollTop: event.currentTarget.scrollTop
    };
    setIsPanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const panState = panStateRef.current;
    if (!panState || panState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - panState.startX;
    const deltaY = event.clientY - panState.startY;
    event.currentTarget.scrollLeft = panState.scrollLeft - deltaX;
    event.currentTarget.scrollTop = panState.scrollTop - deltaY;
  };

  return (
    <div
      className={`mermaid-svg${isPanning ? " is-panning" : ""}`}
      style={mermaidZoomStyle}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopPanning}
      onPointerCancel={stopPanning}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

type PreviewPaneProps = {
  markdown: string;
  documentMode: DocumentMode;
  renderVersion: number;
  diagramZoom: number;
  onDiagramWheel: (deltaY: number) => void;
  mermaidBlocksById: Record<string, MermaidBlock>;
};

function PreviewPane({
  markdown,
  documentMode,
  renderVersion,
  diagramZoom,
  onDiagramWheel,
  mermaidBlocksById
}: PreviewPaneProps) {
  const parsedMermaidBlocks = useMemo(
    () => extractMermaidBlocks(markdown, documentMode),
    [markdown, documentMode]
  );

  let mermaidCursor = 0;
  const standaloneMermaidBlock = parsedMermaidBlocks[0];
  const standaloneRendered = standaloneMermaidBlock
    ? mermaidBlocksById[standaloneMermaidBlock.id]
    : undefined;
  const mermaidZoomStyle = { "--diagram-zoom": String(diagramZoom) } as CSSProperties;

  return (
    <section className="pane-frame">
      <div className="pane-header">
        <h2>Preview</h2>
        <p>Mermaid snapshot #{renderVersion}</p>
      </div>

      <div className="preview-body">
        {documentMode === "mermaid" && standaloneMermaidBlock ? (
          standaloneRendered?.renderedSvg ? (
            <div className="mermaid-card">
              <MermaidViewport
                svg={standaloneRendered.renderedSvg}
                mermaidZoomStyle={mermaidZoomStyle}
                onDiagramWheel={onDiagramWheel}
              />
            </div>
          ) : standaloneRendered?.error ? (
            <div className="mermaid-card mermaid-error">
              <div className="mermaid-caption">Mermaid render failed</div>
              <pre>{standaloneRendered.error}</pre>
              <pre className="mermaid-source">{standaloneMermaidBlock.source}</pre>
            </div>
          ) : (
            <div className="mermaid-card mermaid-pending">
              <div className="mermaid-caption">Not rendered yet</div>
              <pre className="mermaid-source">{standaloneMermaidBlock.source}</pre>
            </div>
          )
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ ...props }) => (
                <a {...props} target="_blank" rel="noreferrer noopener" />
              ),
              code: ({ className, children, ...props }: any) => {
                const languageMatch = /language-(\S+)/.exec(className ?? "");
                const language = languageMatch?.[1]?.toLowerCase() ?? "";
                const value = String(children ?? "").replace(/\n$/, "");

                if (language === "mermaid") {
                  const block = parsedMermaidBlocks[mermaidCursor];
                  mermaidCursor += 1;

                  if (!block) {
                    return (
                      <pre className="code-block">
                        <code className={className}>{value}</code>
                      </pre>
                    );
                  }

                  const rendered = mermaidBlocksById[block.id];

                  if (rendered?.renderedSvg) {
                    return (
                      <div className="mermaid-card">
                        <MermaidViewport
                          svg={rendered.renderedSvg}
                          mermaidZoomStyle={mermaidZoomStyle}
                          onDiagramWheel={onDiagramWheel}
                        />
                      </div>
                    );
                  }

                  if (rendered?.error) {
                    return (
                      <div className="mermaid-card mermaid-error">
                        <div className="mermaid-caption">Mermaid render failed</div>
                        <pre>{rendered.error}</pre>
                        <pre className="mermaid-source">{value}</pre>
                      </div>
                    );
                  }

                  return (
                    <div className="mermaid-card mermaid-pending">
                      <div className="mermaid-caption">Not rendered yet</div>
                      <pre className="mermaid-source">{value}</pre>
                    </div>
                  );
                }

                if (!className) {
                  return (
                    <code className="inline-code" {...props}>
                      {children}
                    </code>
                  );
                }

                return (
                  <pre className="code-block">
                    <code className={className} {...props}>
                      {value}
                    </code>
                  </pre>
                );
              }
            }}
          >
            {markdown}
          </ReactMarkdown>
        )}
      </div>
    </section>
  );
}

export default PreviewPane;
