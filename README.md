# Templates

A Nimbalyst extension for saving reusable text/markdown templates and inserting them into documents via a slash command.

## Features

- **Create / edit / delete templates** from `Settings → Templates`.
- **Insert with `/template`** — type the slash command in any rich-text or markdown document, pick a saved template, and its content lands at your cursor.
- **Markdown-aware insertion** — `# Heading`, `- list`, `- [ ] task`, `**bold**`, etc. render as proper formatted nodes, not raw markdown characters.
- **Per-workspace** — each project keeps its own templates in `nimbalyst-local/templates.json`. Commit that file to share templates with your team, or `.gitignore` it for personal use.
- **Keyword search** in the slash picker; `↑↓ Enter Esc` for keyboard navigation.

## Quick start

1. Open `Settings → Templates`.
2. Click **Seed example templates** for a starter pair, or **New template** to create your own.
3. Open any markdown or rich document, type `/template`, pick one, and watch the content appear.

## How templates are stored

Templates live in your workspace at `nimbalyst-local/templates.json`:

```json
{
  "schemaVersion": 1,
  "templates": [
    {
      "id": "uuid",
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

Hand-editing this file is supported — the extension will reload from disk every time you open the picker.

## Architecture

| Piece | Where | What |
| --- | --- | --- |
| `slashCommands` | `manifest.json` | Registers `/template` in the host slash picker. |
| `slashCommandHandlers.insertTemplate` | `src/slashCommand.ts` | Zero-arg handler that flips a module-scoped flag to open the picker. |
| `hostComponents.TemplatePickerMenuHost` | `src/components/TemplatePickerMenuHost.tsx` | Mounted picker UI with search + keyboard nav. Loads templates on each open. |
| `settingsPanel.TemplatesSettingsPanel` | `src/components/TemplatesSettingsPanel.tsx` | CRUD UI inside Settings. |
| Storage | `src/storage.ts` | Reads/writes one JSON file via `ExtensionFileSystemService`. No in-memory cache. |
| Markdown insertion | `src/insert.ts` | Headless Lexical editor parses markdown; JSON round-trip re-instantiates nodes in the host editor. |

## Development

```bash
npm install
```

Then iterate from inside Nimbalyst using the Extension Dev Tools MCP tools:

| Action | Tool |
| --- | --- |
| Hot-reload after a code change | `mcp__nimbalyst-extension-dev__extension_reload` (id: `com.developer.templates`, path: this directory) |
| Check load status | `mcp__nimbalyst-extension-dev__extension_get_status` |
| Read main-process logs | `mcp__nimbalyst-extension-dev__get_main_process_logs` (component: `EXTENSION`) |

`npm run build` works for a one-shot build without installing.

## Known limitations (v1)

- No template variables — inserted content is verbatim. `{{date}}` / `{{filename}}` is a likely v2 follow-up.
- No folder/tag organization in the management UI — flat list with keyword filter only.
- Two Nimbalyst windows open on the same workspace use last-write-wins on `templates.json`. The picker re-reads on each open, so stale data resolves within one slash invocation.
