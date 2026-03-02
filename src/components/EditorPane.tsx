type EditorPaneProps = {
  markdown: string;
  onChange: (next: string) => void;
};

function EditorPane({ markdown, onChange }: EditorPaneProps) {
  return (
    <section className="pane-frame">
      <div className="pane-header">
        <h2>Editor</h2>
        <p>Live Markdown input</p>
      </div>

      <label htmlFor="markdown-editor" className="sr-only">
        Markdown editor
      </label>
      <textarea
        id="markdown-editor"
        className="editor-textarea"
        value={markdown}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
    </section>
  );
}

export default EditorPane;
