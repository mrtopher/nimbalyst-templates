# Templates

A Nimbalyst extension that lets you save reusable text or markdown snippets and drop them into any document with a slash command.

> Type `/template` → pick a saved template → its content appears at your cursor.

Use it for meeting note scaffolds, daily standup templates, recurring email replies, code snippets you keep copy-pasting, or anything else you write more than once.

## Features

- **`/template` slash command** in any rich-text or markdown document. Searchable picker with `↑ ↓ Enter Esc` keyboard navigation.
- **Settings → Templates** for managing the library — create, edit, duplicate, delete.
- **Markdown-aware** — headings, lists, checkboxes, bold/italic, links, and code blocks render as real formatted nodes, not literal `#` and `*` characters.
- **Inline vs block insertion** — single-paragraph templates insert at the cursor without breaking the line; multi-block templates insert as full blocks.
- **Per-workspace storage** in a plain JSON file. Hand-editable, diff-friendly, optionally git-committable for team sharing.
- **Most-recently-edited first** — both the picker and the management UI sort by recency, so the template you're iterating on stays at the top.

## Requirements

- Nimbalyst 0.58.5 or later (the SDK version this extension targets).
- That's it — no permissions other than filesystem access to the workspace.

## Installation

### Option 1 — From source with Extension Dev Tools (recommended for now)

This is the path while the extension isn't published to the marketplace.

1. In Nimbalyst, open **Settings → Advanced** and turn on **Extension Dev Tools**. This exposes the build/install MCP tools to your AI agent.
2. Clone or download this repository somewhere on your machine:
   ```bash
   git clone <this-repo-url> ~/extensions/templates
   cd ~/extensions/templates
   npm install
   ```
3. Ask Claude (or any AI agent in Nimbalyst) to install it:
   > "Install the templates extension from `~/extensions/templates`."

   The agent will use the `extension_install` MCP tool to build and install it. After install completes, the `/template` slash command and the `Settings → Templates` panel become available immediately — no restart needed.

### Option 2 — Manual side-load (no agent / no Dev Tools)

Useful if you want to install without enabling Dev Tools, or to ship pre-built copies to teammates.

1. From the project directory, build the extension:
   ```bash
   npm install
   npm run build
   ```
2. Copy the project into Nimbalyst's user-extensions directory:
   ```bash
   mkdir -p ~/Library/Application\ Support/@nimbalyst/electron/extensions/com.github.mrtopher.templates
   cp manifest.json ~/Library/Application\ Support/@nimbalyst/electron/extensions/com.github.mrtopher.templates/
   cp -r dist ~/Library/Application\ Support/@nimbalyst/electron/extensions/com.github.mrtopher.templates/
   ```
3. Fully quit Nimbalyst (Cmd-Q) and relaunch. The extension is discovered on startup.

**Windows / Linux:** the extensions directory differs (`%APPDATA%\@nimbalyst\electron\extensions\` on Windows, `~/.config/@nimbalyst/electron/extensions/` on Linux). Otherwise the steps are identical.

### Option 3 — Nimbalyst Marketplace (future)

Not published yet. Once it is, install will be a single click from `Settings → Extensions → Marketplace`.

## Usage

### Creating templates

1. Open **Settings → Templates**.
2. The first time, the panel is empty. Click **Seed example templates** to get two starters ("Meeting notes" and "Daily standup"), or **New template** to create one from scratch.
3. Fill in:
   - **Name** — shown in the picker. Required.
   - **Description** (optional) — short reminder of what this template is for.
   - **Keywords** (optional, comma-separated) — extra search terms beyond the name.
   - **Content** — the text or markdown that gets inserted at the cursor.
4. Click **Save**. Your new template jumps to the top of the list.

### Inserting a template

1. In any markdown or rich-text document, type `/` and look for the **Template** entry in the slash picker.
2. Hit Enter on it (or click). A small picker appears with all your saved templates.
3. Type to filter (matches against name, description, and keywords), use `↑ ↓` to highlight, `Enter` to insert, `Esc` to cancel.
4. The selected template's content lands at your cursor:
   - If the template is a single line of inline content, it's inserted in-place.
   - If it spans multiple blocks (headings, lists, paragraphs), those blocks are inserted at the cursor and the rest of the document shifts down.

### Sharing templates with a team

Because templates are stored as a plain JSON file at `nimbalyst-local/templates.json` in your workspace, you have three options:

- **Commit it** — `git add nimbalyst-local/templates.json`. Everyone on the project gets the same template library.
- **Gitignore it** — add `nimbalyst-local/templates.json` to `.gitignore` for personal templates that don't belong in the repo.
- **Hand-edit it** — the file is human-readable JSON. Editing it directly is supported; the picker re-reads from disk every time it opens.

## Where templates are stored

Per-workspace, at `nimbalyst-local/templates.json` in the workspace root. Schema:

```json
{
  "schemaVersion": 1,
  "templates": [
    {
      "id": "<uuid>",
      "name": "Meeting notes",
      "description": "Standard scaffold for a meeting",
      "content": "# Meeting notes\n\nAttendees:\n- \n",
      "keywords": ["meeting", "notes"],
      "createdAt": "2026-05-11T17:00:00.000Z",
      "updatedAt": "2026-05-11T17:00:00.000Z"
    }
  ]
}
```

If you hand-edit the file and produce invalid JSON, the extension shows an error and falls back to an empty list — it does **not** overwrite your file, so you can fix it by hand and reload.

## Known limitations

- **No variables / placeholders** in v1. Templates are inserted verbatim. `{{date}}`, `{{filename}}`, and prompted variables are likely v2 follow-ups.
- **No folders or tags** in the management UI. Flat list with keyword filter is the only organization in v1.
- **Last-write-wins** when two Nimbalyst windows are open on the same workspace and both save templates. The picker re-reads on each open, so a stale view resolves within one slash-command invocation.

## For contributors

### Project layout

```
src/
  index.ts                        # Entry — exports + activate(); captures services
  services.ts                     # Module-level holder for ExtensionServices
  storage.ts                      # JSON file read/write via ExtensionFileSystemService
  types.ts                        # StoredTemplate / TemplatesFile types
  insert.ts                       # Markdown → Lexical insertion at cursor
  slashCommand.ts                 # /template handler (zero-arg, opens picker)
  host.d.ts                       # window.__editorRegistry / __currentDocumentPath types
  components/
    TemplatePickerMenuHost.tsx    # Slash-picker UI
    TemplatesSettingsPanel.tsx    # Settings CRUD panel
    TemplateEditor.tsx            # New/edit form
manifest.json                     # Declares contributions
tests/basics.spec.ts              # Playwright smoke test
nimbalyst-local/plans/            # Design plan with v2 candidates
```

### Architecture

| Piece | What it does |
| --- | --- |
| `slashCommands` (manifest) | Registers `/template` in the host picker. |
| `slashCommandHandlers.insertTemplate` | Zero-arg handler that flips a module-scoped flag to open the picker. |
| `hostComponents.TemplatePickerMenuHost` | Mounted picker UI. Reads templates from disk each time it opens — no in-memory cache means edits in Settings are reflected immediately. |
| `settingsPanel.TemplatesSettingsPanel` | CRUD UI in `Settings → Templates`. |
| `src/insert.ts` | Parses markdown in a throwaway headless Lexical editor, then round-trips the parsed subtree through `editorState.toJSON().root.children` and re-instantiates the nodes in the host editor's update context via `klass.importJSON()`. Looks up the active editor through host-injected `window.__editorRegistry`. |
| `src/storage.ts` | One JSON file at `nimbalyst-local/templates.json`. Sorted by `updatedAt` descending. `loadTemplates()` gracefully handles missing file / malformed JSON. |

### Development workflow

```bash
npm install
```

Then iterate from inside Nimbalyst with the Extension Dev Tools MCP tools (require **Settings → Advanced → Extension Dev Tools** enabled):

| Action | MCP tool |
| --- | --- |
| Hot-reload after a code change | `mcp__nimbalyst-extension-dev__extension_reload` — id `com.github.mrtopher.templates`, path = this directory |
| Check load status | `mcp__nimbalyst-extension-dev__extension_get_status` |
| Main-process logs | `mcp__nimbalyst-extension-dev__get_main_process_logs` (component `EXTENSION`) |
| Uninstall | `mcp__nimbalyst-extension-dev__extension_uninstall` |

`npm run build` performs a one-shot build into `dist/` without installing.

### Testing

```bash
# inside Nimbalyst with Extension Dev Tools enabled
mcp__nimbalyst-extension-dev__extension_test_run testFile=$(pwd)/tests/basics.spec.ts
```

## License

MIT.
