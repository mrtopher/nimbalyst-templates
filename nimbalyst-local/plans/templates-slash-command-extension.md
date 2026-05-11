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
  updated: "2026-05-11T18:15:00.000Z"
  progress: 100
---

# Templates Slash-Command Extension

## Summary

A Nimbalyst extension that lets users **create, save, and reuse text templates** and insert them into a document by typing a slash command. The classic Notion-style "snippet" workflow: type `/`, pick a saved template, the content appears at the cursor.

This plan reuses the existing `com.github.mrtopher.templates` starter scaffold in this repo. (Originally scaffolded as `com.developer.templates`; renamed before publish.)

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

See [v2 Candidates](#v2-candidates) below for the prioritized follow-up backlog.

## v2 Candidates

Prioritized backlog of follow-up work, ordered by **value ÷ effort**. Effort is t-shirt sized — **S** ≈ a couple of hours, **M** ≈ half a day, **L** ≈ a day or more. Pick from the top when you next pick up the extension.

### Tier 1 — high value, small effort

1. **Auto-substitution placeholders** — `{{date}}`, `{{time}}`, `{{filename}}`, `{{workspace}}`, `{{cursor}}` resolved at insertion time.
   *Why:* The single most-asked-for snippet feature; takes templates from "static text" to "useful boilerplate."
   *Sketch:* Add a `resolvePlaceholders(content, ctx): string` pass in `insert.ts` before the markdown parser runs. `ctx` includes `currentDocumentPath`, `workspacePath`, current Date. Use a non-capturing regex `\\{\\{(\\w+)\\}\\}`. `{{cursor}}` is special — split content at the marker, insert both halves, place cursor in between.
   *Effort:* **S**

2. **Open-picker hotkey** — bind `Cmd+Shift+T` (or user-configurable) to skip the `/` step.
   *Why:* Power users want one-keystroke access; the slash picker is two interactions deep today.
   *Sketch:* Add a `commands` + `keybindings` contribution to `manifest.json` pointing at a new `commands.openTemplatePicker` handler that calls the same `opener()` the slash handler does. The picker host already centralizes that callback.
   *Effort:* **S**

3. **"Recently inserted" section at the top of the picker** — first 3 entries the user picked, even when the search box is empty.
   *Why:* Combats the cost of keeping a long template list — the 80/20 rule is fierce on snippets.
   *Sketch:* Add `lastUsedAt: string | undefined` to `StoredTemplate`. Update it in `insertAtCursor` (before insertion, fire-and-forget call to `upsertTemplate`). In the picker, group "Recent" (top 3 by `lastUsedAt` desc) above "All templates" when query is empty.
   *Effort:* **S**

### Tier 2 — high value, moderate effort

4. **Prompted variables** — `{{client_name?}}` (or similar syntax) pauses insertion to ask the user, then substitutes.
   *Why:* Closes the gap to TextExpander / Notion-template feature parity. Especially valuable for client-name, project-name, recipient-name patterns.
   *Sketch:* Extend the placeholder syntax with an optional `?` to mark "prompt me." On insert, scan the template for prompted placeholders, show a small form (re-use the `TemplateEditor` form-field styling) collecting values, then run the same substitution pass as Tier-1 item 1.
   *Effort:* **M**

5. **Live markdown preview pane in `TemplateEditor`** — split-pane: textarea on the left, rendered preview on the right.
   *Why:* Authoring multi-block templates is currently blind. The picker shows raw content; the inserted result shows the rendered output. Users have to context-switch.
   *Sketch:* Re-use the same headless-Lexical pattern from `insert.ts` to parse the content textarea into JSX-renderable nodes. Or simpler: use a third-party markdown renderer (e.g. `marked` + `DOMPurify`) for preview only.
   *Effort:* **M**

6. **AI-assisted template generation** — "Generate from description" button in `TemplateEditor`.
   *Why:* Lowers the activation energy for new templates — describe what you want, get a draft.
   *Sketch:* Add `permissions.ai: true` to the manifest. In the editor, add a button that opens a small prompt input ("What should this template be?"), calls `services.ai.chatCompletion` with a system prompt like "Generate a markdown template for the following purpose. Output only the template content, no commentary," and fills the content textarea with the response.
   *Effort:* **M**

7. **Import / export** — drag a JSON file onto the Settings panel to bulk-import; "Export" button writes the current library to a downloadable file.
   *Why:* Sharing template packs across workspaces, teams, or Nimbalyst installs. Also a backup mechanism.
   *Sketch:* Import: parse JSON, validate against `isTemplatesFile`, prompt user "Merge with existing or replace?", then either `upsertTemplate` each or `saveTemplates(imported)`. Export: read the file directly from `nimbalyst-local/templates.json`, use the clipboard helper from `@nimbalyst/extension-sdk` (`copyToClipboard`) to stash the JSON.
   *Effort:* **M**

### Tier 3 — depends on Nimbalyst evolution or usage signals

7b. **Switch to GitHub Releases tarball distribution** (distribution mechanic, not a feature).
    *Why:* `dist/` is currently committed to git so marketplace-from-URL installs work without a build step. That's a workable hack but bloats history with binary diffs and re-derived artifacts. The cleaner long-term contract is to publish a release tarball per version that the marketplace fetches instead.
    *Sketch:* Add a GitHub Actions workflow that, on tag push, runs `npm install && npm run build`, packages `manifest.json + dist/` into a tarball, and attaches it to a GitHub release. Add `dist/` back to `.gitignore`. The marketplace would consume the release tarball rather than cloning the repo. Depends on the marketplace supporting release-asset URLs as install sources.
    *Effort:* **S** for the workflow once the marketplace supports it; the dependency is on the host side.



8. **Sidebar panel as an alternative to the Settings panel** — the "Both" option we declined in v1.
   *Why:* Settings is hidden behind a chrome path; a sidebar panel would surface templates while writing. Only pursue if real users complain about the round-trip cost.
   *Sketch:* Add a `panels` contribution with `placement: "sidebar"`. Reuse `TemplatesSettingsPanel` body — only the chrome around it changes. Settings panel remains for power management; sidebar is a quick-access surface.
   *Effort:* **M**

9. **Global library + per-workspace overrides** — the "Both" option we declined for storage scope.
   *Why:* Once you've built a library, copying it across every workspace is annoying. Only useful if you see yourself maintaining a stable set of cross-project templates.
   *Sketch:* Use `ExtensionStorage.getGlobal/setGlobal` for a global library; merge with `nimbalyst-local/templates.json` on read. UI: tab or filter chip in the Settings panel toggling Global / Workspace / Both. New template's destination is a save-time choice.
   *Effort:* **L** — non-trivial because every CRUD path has to know which scope it's editing.

10. **Folder / tag organization** — group templates into folders or apply multiple tags.
    *Why:* Becomes necessary when a user has 50+ templates. Skip until that's the pain point.
    *Sketch:* Add an optional `folder?: string` field to `StoredTemplate`. Tree view in the Settings panel, breadcrumb filter in the picker. Tags would be more flexible but add UI complexity.
    *Effort:* **L**

### Tier 4 — quality-of-life polish

11. **Full-text content search** — search box matches against `content`, not just `name + description + keywords`.
    *Why:* Lets you find a template by remembering a phrase inside it. Easy if there are few templates; gets slow at scale.
    *Effort:* **S** for the search, but probably bundle with a real fuzzy-match library like fuse.js if 30+ templates.

12. **Auto-deduplicate names on duplicate** — clicking Duplicate produces "Standup (copy)" rather than two "Standup" rows.
    *Why:* Tiny UX papercut. Currently produces visually identical rows.
    *Effort:* **S** — 5-line change in `TemplatesSettingsPanel`'s Duplicate handler.

13. **Confirm before overwriting a template via import** — currently the merge logic in candidate #7 needs to handle name collisions; a "Skip / Overwrite / Skip All / Overwrite All" prompt is worth it.
    *Effort:* **S**, but pursue alongside #7.

### Not planned

These were considered and explicitly rejected; including them here so they don't get re-proposed.

- **Multi-cursor / multi-insert** (insert multiple templates back-to-back from one picker invocation). Niche; the user can re-trigger `/template` instead.
- **Real-time sync across windows on the same workspace** (e.g., file watcher + reload). The "picker re-reads on every open" approach already handles this with zero machinery.
- **A custom Lexical node for template insertion** (originally a Phase 0 fallback). We don't need it — the `selection.insertNodes()` + JSON-round-trip path works and produces native block nodes.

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
