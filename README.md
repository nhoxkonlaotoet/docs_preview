# MD Mermaid Preview

Local web app to preview Markdown and Mermaid diagrams quickly.

## Run locally

```bash
npm install
npm run dev
```

## Push GitHub + Auto Deploy

1. Create a new GitHub repo (empty, no README/license).
2. Run:

```bash
git init
git add .
git commit -m "init markdown mermaid preview"
git branch -M main
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

3. In GitHub repo settings:
   - Go to `Settings -> Pages`
   - Set `Build and deployment -> Source` to `GitHub Actions`

After pushing to `main`, workflow `.github/workflows/deploy-pages.yml` will build and deploy automatically.

## Features

- Split editor/preview layout
- GFM Markdown rendering (table, checklist, etc.)
- Mermaid diagrams render only when clicking `Refresh Diagram`
- Open `.md/.markdown` and `.mmd/.mermaid` files
- `.mmd` Mermaid source renders as a full diagram in preview
- Zoom in/out diagram with toolbar controls or `Ctrl + mouse wheel`
- Click and drag diagram to pan when content overflows
- Open/Save directly to local files via File System Access API (Chromium)
- Fallback upload/download when API is unavailable
- Light/dark theme and responsive mobile layout
