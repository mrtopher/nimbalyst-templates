---
planStatus:
  planId: plan-templates-slash-command-extension
  title: Templates Slash-Command Extension
  status: in-review
  planType: feature
  priority: medium
  owner: chris
  stakeholders: []
  tags:
    - extension
    - templates
    - slash-commands
    - productivity
  created: "2026-05-11"
  updated: "2026-05-11T18:00:00.000Z"
  progress: 95
---

# Templates Slash-Command Extension

## Summary

A Nimbalyst extension that lets users **create, save, and reuse text templates** and insert them into a document by typing a slash command. The classic Notion-style "snippet" workflow: type `/`, pick a saved template, the content appears at the cursor.

This plan reuses the existing `com.developer.templates` starter scaffold in this repo.

## Goals

- Users can create, edit, and delete named templates from a UI inside Nimbalyst.
- Users can insert any saved template into the current document via the slash-command picker.
- Templates persist **per workspace** across Nimbalyst sessions — each project has its own set.
- The extension feels native to Nimbalyst — reuses the host's existing slash-command picker rather than inventing a custom keyboard hook.

## Resolved Design Decisions

These were decided up front (see "Open Design Questions" below for context on what was considered):

| Decision | Choice | Implication |
| --- | --- | --- |
| Storage scope | **Per-workspace** | Each project has its own template library. |
| Storage backend | **Flat-file via `ExtensionFileSystemService`** | One JSON file at `nimbalyst-local/templates.json` at the workspace root. Reachable uniformly from every extension surface because the service hangs off `ExtensionContext.services`. Requires `permissions.filesystem: true`. |
| Placeholders / variables | **None in v1** | Templates are raw text/markdown. `{{date}}` etc. can be added later without breaking existing data. |
| Management UI | **Settings panel only** | Use `contributions.settingsPanel`. No sidebar panel in v1. |
| Document types supported | **Rich/collab docs and Markdown** | Wherever Nimbalyst's slash-command picker already appears. |

## Non-Goals (v1)

- Multi-user sharing of templates / syncing to a backend.
- Rich-content templates (images, embedded widgets, custom Lexical nodes). v1 is text/markdown only.
- Conditional logic or scripting inside templates (think Notion / TextExpander macros).
- Importing templates from external snippet managers.

## High-Level Architecture

The extension contributes four things to Nimbalyst:

| Contribution | Purpose |
| --- | --- |
| `slashCommands` (one entry) | Adds `/template` to the document slash picker. Selecting it opens an in-document picker listing all saved templates for the current workspace. |
| `settingsPanel` | A "Templates" section inside Settings where users create / edit / delete templates. |
| `hostComponents` (picker UI) | A small React component that renders the secondary picker — shown after the user picks `/template` — listing the saved templates so they can be chosen. |
| Storage | One JSON file at `nimbalyst-local/templates.json` in the workspace root, read/written via `ExtensionFileSystemService`. The service handle is captured in a module-scoped variable during `activate()` so every surface can reach it. |

```mermaid
flowchart LR
  User -->|"types /template"| Picker[Host slash-command picker]
  Picker -->|"selects /template"| Handler[slashCommandHandlers.insertTemplate]
  Handler -->|"opens"| SecondaryPicker[TemplatePickerMenuHost]
  SecondaryPicker -->|"user picks template"| Insert[Insert template content at cursor]
  Insert --> Doc[(Active document)]

  Settings["Settings &gt; Templates panel"] <-->|"CRUD"| Store[("nimbalyst-local/templates.json")]
  SecondaryPicker -->|"reads"| Store
  Handler -.->|"reads via module-scoped services"| Store
```

## Data Model

Saved templates are stored as a single JSON file at `nimbalyst-local/templates.json` in the workspace root:

```ts
type StoredTemplate = {
  id: string;            // uuid
  name: string;          // shown in picker; used as match string for filtering
  description?: string;  // optional secondary text in picker
  content: string;       // raw text/markdown inserted at cursor
  keywords?: string[];   // optional extra match terms (e.g. "todo", "checklist")
  createdAt: string;     // ISO timestamp
  updatedAt: string;     // ISO timestamp
};

type TemplatesFile = {
  schemaVersion: 1;
  templates: StoredTemplate[];
};

// path:  <workspace>/nimbalyst-local/templates.json
// shape: TemplatesFile (pretty-printed JSON)
```

### Why a single file vs file-per-template?

The SDK's `ExtensionFileSystemService` exposes `readFile`, `writeFile`, `fileExists`, and `findFiles` — but **no `deleteFile`**. That makes "delete template" awkward in a file-per-template layout (you'd have to track tombstones). A single-file layout side-steps this: deletion is just "rewrite the JSON without that entry." Pros:

- Atomic reads/writes — no partial state visible during a save.
- Trivial deletion.
- Humans can hand-edit one file if they want.
- Easy to commit to git for team-shared template libraries.

The downside — worse git diffs and harder cherry-picking when many templates change at once — is acceptable for v1 and reversible later.

### Concurrency

Two Nimbalyst windows open on the same workspace could both `writeFile` and step on each other. v1 mitigation: the settings panel writes the full list using a "read → modify → write" cycle and trusts last-write-wins. We document this and revisit if it becomes a real problem.

## File Layout

Building on the existing scaffold:

```
templates/
  manifest.json
  package.json
  vite.config.ts
  tsconfig.json
  src/
    index.tsx                  # activate/deactivate, exports; captures services in module scope
    services.ts                # module-level services holder (set by activate)
    storage.ts                 # load/save TemplatesFile via ExtensionFileSystemService
    types.ts                   # StoredTemplate, TemplatesFile, shared types
    insert.ts                  # insertAtCursor() helper (mechanism validated in Phase 0)
    slashCommand.ts            # slashCommandHandlers.insertTemplate (opens picker)
    components/
      TemplatesSettingsPanel.tsx  # CRUD UI rendered inside Settings
      TemplateEditor.tsx          # form to create / edit one template
      TemplatePickerMenuHost.tsx  # secondary picker UI for insertion
    styles.css
  tests/
    storage.spec.ts            # serialization round-trip, defaults
    settings-panel.spec.ts     # CRUD via Playwright (extension_test_run)
    insert.spec.ts             # /template picker → insertion round-trip
```

## Manifest Changes

Update `manifest.json` with these contributions (additions only):

```json
{
  "permissions": {
    "filesystem": true
  },
  "contributions": {
    "slashCommands": [
      {
        "id": "templates.insert",
        "title": "Template",
        "description": "Insert a saved template",
        "icon": "description",
        "keywords": ["template", "snippet", "insert"],
        "handler": "insertTemplate"
      }
    ],
    "settingsPanel": {
      "component": "TemplatesSettingsPanel",
      "title": "Templates",
      "icon": "description",
      "order": 100
    },
    "hostComponents": ["TemplatePickerMenuHost"]
  }
}
```

Notes:
- `permissions.filesystem: true` is required because templates are stored as a JSON file in the workspace via `ExtensionFileSystemService`.
- No `permissions.ai` needed in v1. (A future "Generate a template with AI" feature would add this.)
- `apiVersion: "1.0.0"` already present in the scaffold.

## Implementation Phases

### Phase 0 — Validate the insertion mechanism (de-risk)

The flat-file decision resolves the storage-access problem (we capture `services` in module scope during `activate()` and reach the filesystem from any surface), but **one real unknown remains**: how a `() => void` slash-command handler actually inserts content at the user's cursor in the active document. The public SDK docs document the `slashCommands` contribution but don't spell out the insertion primitive. The bundled `datamodellm` extension dispatches a Lexical command (`INSERT_DATAMODEL_COMMAND`) to insert a custom node, but for plain text/markdown templates we need something simpler.

Tasks:
1. Build a throwaway slash command that inserts a hardcoded string (e.g. `"Hello from Templates"`).
2. Try, in order:
   - A global host helper on `window.__nimbalyst*` (or similar) that exposes `insertText(...)` at the current selection.
   - A generic Lexical `INSERT_TEXT_COMMAND` / `INSERT_PARAGRAPH_COMMAND` dispatched from inside the handler.
   - As a fallback, a minimal custom Lexical node that holds raw markdown plus a transformer for round-tripping.
3. Capture the working mechanism in `src/insert.ts` as a small `insertAtCursor(content: string): Promise<void>` helper that the rest of the code uses.
4. Document the chosen mechanism in code comments and in this plan.

**Exit criteria:** Running `/template` in a `.md` document inserts hardcoded text at the cursor.

### Phase 1 — Storage layer

1. Define `StoredTemplate` and `TemplatesFile` types in `src/types.ts`.
2. Implement `src/services.ts` — a module-level holder for `ExtensionServices`, set during `activate()` and consumed everywhere else.
3. Implement `src/storage.ts`:
   - `loadTemplates(): Promise<StoredTemplate[]>` — reads `nimbalyst-local/templates.json`. Returns `[]` if the file is missing (uses `fileExists` first to avoid noisy errors). Validates `schemaVersion`.
   - `saveTemplates(list): Promise<void>` — writes back the full `TemplatesFile` with pretty-printed JSON.
   - `upsertTemplate(template)`, `deleteTemplate(id)`, `reorder(idsInNewOrder)` — convenience helpers that load-modify-save.
   - Handles JSON parse errors gracefully by surfacing a `ui.showError` and falling back to `[]` (without overwriting the corrupted file).
4. Unit tests for the helpers in `tests/storage.spec.ts`, including: missing file, empty file, malformed JSON, version mismatch.

### Phase 2 — Settings panel CRUD UI

1. Register a `settingsPanel` entry pointing at `TemplatesSettingsPanel`.
2. Build `TemplatesSettingsPanel.tsx`:
   - Receives `SettingsPanelProps { storage, theme }` (storage prop is unused — we read/write via the module-level filesystem service instead).
   - Lists all templates by name with description and "last updated".
   - Buttons: **New template**, **Edit**, **Delete** (with confirmation), **Duplicate**.
   - Empty state with a one-click sample template and a note that templates are per-workspace and live at `nimbalyst-local/templates.json`.
3. Build `TemplateEditor.tsx`:
   - Fields: name, description, keywords (comma-separated), content (multiline textarea, monospace for markdown).
   - Save / Cancel buttons. Save updates storage and refreshes the panel.
4. Use Nimbalyst CSS vars (`--nim-bg`, `--nim-text`, etc.) so the panel matches host theme automatically.

### Phase 3 — Secondary picker for insertion

1. Build `TemplatePickerMenuHost.tsx`:
   - A small floating menu listing saved templates, filterable by typing.
   - Renders into whatever DOM slot the host gives it (the same pattern `DataModelPickerMenuHost` uses).
   - Picking a template calls `insertAtCursor(template.content)` from Phase 0.
   - Pressing `Esc` closes without inserting.
2. Wire `slashCommandHandlers.insertTemplate` to show this picker.

### Phase 4 — Polish

1. Sort templates by most-recently-used (track last-used timestamp in `StoredTemplate`).
2. Keyword search in the secondary picker matches `name + description + keywords`.
3. Sensible defaults / first-run: if `nimbalyst-local/templates.json` does not exist, the settings panel's empty state offers a one-click "Seed example templates" action that creates two starter entries ("Meeting notes", "Daily standup"). We **don't** auto-seed on activate — users should see an empty workspace until they explicitly add templates.
4. Confirm-on-delete dialog.

### Phase 5 — Testing & docs

1. Playwright tests via `extension_test_run`:
   - Create a template through the Settings > Templates panel.
   - Open a `.md` file and run the slash command to insert it.
   - Verify the inserted text matches.
   - Verify `nimbalyst-local/templates.json` exists and contains the expected JSON after the test.
2. Update `README.md` with usage instructions and a screenshot.
3. Run `extension_reload` and smoke-test in a real `.md` file inside Nimbalyst.

## Open Design Questions (resolved)

These were considered up front and resolved before implementation. Recorded for posterity and for the v2 conversation:

1. **Storage scope** — global vs **per-workspace** vs both. → Per-workspace.
2. **Variable placeholders in v1** — none vs auto-only (`{{date}}`, `{{filename}}`) vs auto + prompted. → **None in v1.** Worth revisiting once usage exists.
3. **Management surface** — sidebar panel vs **settings panel only** vs both. → Settings only.
4. **Document types** — **rich/collab docs and Markdown** vs Markdown only vs every text editor. → Rich docs and Markdown.

Likely v2 follow-ups based on these choices:
- Adding `{{date}}` and `{{filename}}` substitutions (low effort, high payoff).
- "Promote workspace template to global library" action once we know if users genuinely want shared templates.
- Sidebar panel if Settings-only proves too slow to iterate on templates in practice.

## Risks & Unknowns

| Risk | Mitigation |
| --- | --- |
| The slash-command insertion API for plain text isn't publicly documented; Phase 0 prototype may discover the host doesn't expose what we need. | Phase 0 explicitly de-risks this before any UI work. If insertion truly requires a custom Lexical node, scope expands to add `contributions.nodes` + a transformer. |
| `slashCommands` may only fire in rich/collab docs, not plain text editors. | Confirm during Phase 0 prototype. Document in README which file types are supported. |
| Two Nimbalyst windows on the same workspace race on `writeFile`. | v1 accepts last-write-wins. The settings panel re-reads on focus so users see the latest state. Revisit if real users hit this. |
| `nimbalyst-local/templates.json` is corrupted by hand-editing or a partial write. | `loadTemplates()` catches parse errors, surfaces `ui.showError`, and **does not** overwrite the file — preserves user data for manual recovery. |
| `ExtensionFileSystemService` has no `deleteFile`. | Single-file storage sidesteps this entirely — "delete template" is just a rewrite. Documented in the data-model section. |
| Users may accumulate hundreds of templates and want folders/tags. | Out of scope for v1. Flat list with keyword filter is sufficient until users complain. |
| Insertion content could include trailing newlines / markdown that breaks formatting at the cursor. | Trim trailing whitespace before insertion; document v1 limitations. |

## Success Criteria

- A user can open `Settings > Templates`, create a "Meeting notes" template, then in a fresh `.md` file type `/template`, pick "Meeting notes", and see the template's content appear at the cursor.
- Templates persist after restarting Nimbalyst (written as JSON to `nimbalyst-local/templates.json` in the workspace root).
- The slash command shows up in the host picker without restarting after `extension_reload`.
- Templates created in workspace A are **not** visible in workspace B (per-workspace isolation by virtue of being a file in workspace A's tree).
- Playwright test in `tests/insert.spec.ts` runs the end-to-end flow and passes.

## References

- Bundled SDK docs: `/Applications/Nimbalyst.app/Contents/Resources/extension-sdk-docs/`
  - `manifest-reference.md` → `slashCommands`, `settingsPanel`, `hostComponents`, `permissions.filesystem`
  - `api-reference.md` → `slashCommandHandlers`, `ExtensionFileSystemService`, `ExtensionServices`, `SettingsPanelProps`
- Reference implementation: bundled `datamodellm` extension (`/Applications/Nimbalyst.app/Contents/Resources/extensions/datamodellm/`) — only built-in extension that ships a `slashCommands` contribution. Worth studying its `slashCommandHandlers` and `hostComponents` exports during Phase 0.
- Project conventions: `CLAUDE.md` (this repo) for build/install workflow via MCP tools.
