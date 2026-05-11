import { jsxs as c, jsx as o, Fragment as F } from "react/jsx-runtime";
import { useState as h, useRef as R, useEffect as k, useMemo as J, useCallback as L } from "react";
import { $getSelection as _, $isRangeSelection as U, $isElementNode as I, createEditor as j } from "lexical";
import { $convertFromMarkdownString as B, TRANSFORMERS as H } from "@lexical/markdown";
function K(e) {
  const t = e.replace(/\s+$/, "");
  if (!t) return !1;
  const n = window.__currentDocumentPath, r = n ? window.__editorRegistry?.getEditor(n)?.editor : void 0;
  if (!r)
    return console.warn("[Templates] No active editor; cannot insert template."), !1;
  const i = V(t, r);
  return i.length === 0 ? !1 : (r.update(() => {
    const p = _();
    if (!U(p)) return;
    const u = [];
    for (const s of i) {
      const b = P(s, r);
      b && u.push(b);
    }
    if (u.length !== 0) {
      if (u.length === 1) {
        const s = u[0];
        if (s && s.getType() === "paragraph" && I(s)) {
          const b = s.getChildren();
          if (b.length > 0) {
            p.insertNodes(b);
            return;
          }
        }
      }
      p.insertNodes(u);
    }
  }), !0);
}
function V(e, t) {
  const n = Array.from(
    t._nodes.values()
  ).map((p) => p.klass), r = j({
    namespace: "templates-parser",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    nodes: n,
    onError: (p) => console.error("[Templates] parser error", p)
  });
  return r.update(
    () => {
      B(e, H);
    },
    { discrete: !0 }
  ), r.getEditorState().toJSON().root?.children ?? [];
}
function P(e, t) {
  const r = t._nodes.get(e.type);
  if (!r || typeof r.klass.importJSON != "function")
    return console.warn(`[Templates] unknown or non-deserializable node type: ${e.type}`), null;
  const i = r.klass.importJSON(e), p = e.children;
  if (Array.isArray(p) && I(i))
    for (const u of p) {
      const s = P(u, t);
      s && i.append(s);
    }
  return i;
}
let A = null;
function O(e) {
  A = e;
}
const le = {
  insertTemplate: () => {
    A ? A() : console.warn("[Templates] Picker host component not mounted; slash command had no effect.");
  }
};
let N = null;
function W(e) {
  N = e;
}
function $() {
  if (!N)
    throw new Error("[Templates] Extension services accessed before activate()");
  return N;
}
const S = "nimbalyst-local/templates.json", D = 1;
async function C() {
  const { filesystem: e, ui: t } = $();
  if (!await e.fileExists(S))
    return [];
  let n;
  try {
    n = await e.readFile(S);
  } catch (i) {
    return t.showError(`Templates: failed to read ${S}: ${i.message}`), [];
  }
  if (!n.trim())
    return [];
  let r;
  try {
    r = JSON.parse(n);
  } catch {
    return t.showError(`Templates: ${S} is not valid JSON. Fix it by hand or delete it to start fresh.`), [];
  }
  return Q(r) ? E(r.templates) : (t.showError(`Templates: ${S} has an unrecognized shape (expected schemaVersion ${D}).`), []);
}
function E(e) {
  return [...e].sort((t, n) => t.updatedAt < n.updatedAt ? 1 : t.updatedAt > n.updatedAt ? -1 : 0);
}
async function z(e) {
  const { filesystem: t } = $(), n = {
    schemaVersion: D,
    templates: e
  };
  await t.writeFile(S, JSON.stringify(n, null, 2) + `
`);
}
async function M(e) {
  const t = await C(), r = t.findIndex((i) => i.id === e.id) === -1 ? [...t, e] : t.map((i) => i.id === e.id ? e : i);
  return await z(r), E(r);
}
async function q(e) {
  const t = await C(), n = t.filter((r) => r.id !== e);
  return n.length === t.length ? t : (await z(n), E(n));
}
function Y(e = {}) {
  const t = (/* @__PURE__ */ new Date()).toISOString();
  return {
    id: crypto.randomUUID(),
    name: "",
    content: "",
    ...e,
    createdAt: e.createdAt ?? t,
    updatedAt: t
  };
}
function Q(e) {
  if (typeof e != "object" || e === null) return !1;
  const t = e;
  return t.schemaVersion !== D || !Array.isArray(t.templates) ? !1 : t.templates.every(X);
}
function X(e) {
  if (typeof e != "object" || e === null) return !1;
  const t = e;
  return typeof t.id == "string" && typeof t.name == "string" && typeof t.content == "string" && typeof t.createdAt == "string" && typeof t.updatedAt == "string";
}
function G() {
  const [e, t] = h(!1), [n, r] = h([]), [i, p] = h(""), [u, s] = h(0), [b, w] = h(!1), l = R(null), f = R(null);
  k(() => (O(() => {
    p(""), s(0), t(!0);
  }), () => O(null)), []), k(() => {
    if (!e) return;
    let a = !1;
    return w(!0), C().then((m) => {
      a || r(m);
    }).catch((m) => {
      console.error("[Templates] failed to load templates for picker", m);
    }).finally(() => {
      a || w(!1);
    }), () => {
      a = !0;
    };
  }, [e]), k(() => {
    e && requestAnimationFrame(() => l.current?.focus());
  }, [e]), k(() => {
    if (!e) return;
    function a(m) {
      f.current && !f.current.contains(m.target) && t(!1);
    }
    return document.addEventListener("mousedown", a), () => document.removeEventListener("mousedown", a);
  }, [e]);
  const g = J(() => Z(n, i), [n, i]);
  if (k(() => {
    u >= g.length && s(Math.max(0, g.length - 1));
  }, [g.length, u]), !e) return null;
  const T = (a) => {
    K(a.content), t(!1);
  };
  return /* @__PURE__ */ c(
    "div",
    {
      ref: f,
      role: "dialog",
      "aria-label": "Insert template",
      onKeyDown: (a) => {
        if (a.key === "Escape")
          t(!1);
        else if (a.key === "ArrowDown")
          a.preventDefault(), s((m) => Math.min(m + 1, g.length - 1));
        else if (a.key === "ArrowUp")
          a.preventDefault(), s((m) => Math.max(m - 1, 0));
        else if (a.key === "Enter") {
          a.preventDefault();
          const m = g[u];
          m && T(m);
        }
      },
      style: v.dialog,
      children: [
        /* @__PURE__ */ o(
          "input",
          {
            ref: l,
            type: "text",
            value: i,
            onChange: (a) => {
              p(a.target.value), s(0);
            },
            placeholder: "Search templates…",
            style: v.search
          }
        ),
        b ? /* @__PURE__ */ o("div", { style: v.empty, children: "Loading…" }) : g.length === 0 ? /* @__PURE__ */ o("div", { style: v.empty, children: n.length === 0 ? "No templates in this workspace. Add some in Settings → Templates." : "No templates match." }) : /* @__PURE__ */ o("ul", { style: v.list, children: g.map((a, m) => /* @__PURE__ */ o("li", { children: /* @__PURE__ */ c(
          "button",
          {
            type: "button",
            onClick: () => T(a),
            onMouseEnter: () => s(m),
            style: {
              ...v.row,
              background: m === u ? "var(--nim-bg-hover, #2a2a2a)" : "transparent"
            },
            children: [
              /* @__PURE__ */ o("div", { style: v.rowName, children: a.name }),
              a.description && /* @__PURE__ */ o("div", { style: v.rowDescription, children: a.description })
            ]
          }
        ) }, a.id)) }),
        /* @__PURE__ */ o("div", { style: v.hint, children: "↑↓ to navigate · Enter to insert · Esc to close" })
      ]
    }
  );
}
function Z(e, t) {
  const n = t.trim().toLowerCase();
  return n ? e.filter((r) => r.name.toLowerCase().includes(n) || r.description?.toLowerCase().includes(n) ? !0 : r.keywords?.some((i) => i.toLowerCase().includes(n)) ?? !1) : e;
}
const v = {
  dialog: {
    position: "fixed",
    top: "20%",
    left: "50%",
    transform: "translateX(-50%)",
    width: 400,
    maxHeight: "60vh",
    display: "flex",
    flexDirection: "column",
    padding: 8,
    background: "var(--nim-bg-secondary, #1e1e1e)",
    color: "var(--nim-text, #f0f0f0)",
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 8,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3)",
    zIndex: 1e4
  },
  search: {
    padding: "6px 10px",
    background: "var(--nim-bg, #141414)",
    color: "var(--nim-text, #f0f0f0)",
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 4,
    font: "inherit",
    marginBottom: 6
  },
  list: {
    listStyle: "none",
    padding: 0,
    margin: 0,
    overflowY: "auto",
    flex: 1
  },
  row: {
    display: "block",
    width: "100%",
    textAlign: "left",
    padding: "6px 10px",
    background: "transparent",
    color: "inherit",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  },
  rowName: { fontWeight: 500 },
  rowDescription: { fontSize: 12, color: "var(--nim-text-muted, #aaa)", marginTop: 2 },
  empty: { padding: "12px 10px", fontSize: 13, color: "var(--nim-text-muted, #aaa)" },
  hint: { padding: "6px 10px", fontSize: 11, color: "var(--nim-text-muted, #888)", borderTop: "1px solid var(--nim-border, #333)", marginTop: 4 }
};
function ee({ initial: e, onSave: t, onCancel: n }) {
  const [r, i] = h(e?.name ?? ""), [p, u] = h(e?.description ?? ""), [s, b] = h((e?.keywords ?? []).join(", ")), [w, l] = h(e?.content ?? ""), [f, g] = h(!1), T = async () => {
    if (r.trim()) {
      g(!0);
      try {
        const a = {
          ...e ?? Y(),
          name: r.trim(),
          description: p.trim() || void 0,
          keywords: s.split(",").map((m) => m.trim()).filter(Boolean),
          content: w,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        await t(a);
      } finally {
        g(!1);
      }
    }
  };
  return /* @__PURE__ */ c("div", { style: y.container, children: [
    /* @__PURE__ */ o("h3", { style: y.heading, children: e ? "Edit template" : "New template" }),
    /* @__PURE__ */ c("label", { style: y.label, children: [
      "Name",
      /* @__PURE__ */ o(
        "input",
        {
          type: "text",
          value: r,
          onChange: (x) => i(x.target.value),
          autoFocus: !0,
          style: y.input,
          placeholder: "e.g. Meeting notes"
        }
      )
    ] }),
    /* @__PURE__ */ c("label", { style: y.label, children: [
      "Description (optional)",
      /* @__PURE__ */ o(
        "input",
        {
          type: "text",
          value: p,
          onChange: (x) => u(x.target.value),
          style: y.input,
          placeholder: "Short reminder of what this is for"
        }
      )
    ] }),
    /* @__PURE__ */ c("label", { style: y.label, children: [
      "Keywords (comma-separated, optional)",
      /* @__PURE__ */ o(
        "input",
        {
          type: "text",
          value: s,
          onChange: (x) => b(x.target.value),
          style: y.input,
          placeholder: "standup, weekly, retro"
        }
      )
    ] }),
    /* @__PURE__ */ c("label", { style: y.label, children: [
      "Content",
      /* @__PURE__ */ o(
        "textarea",
        {
          value: w,
          onChange: (x) => l(x.target.value),
          rows: 12,
          style: { ...y.input, fontFamily: "var(--nim-font-mono, monospace)", resize: "vertical" },
          placeholder: "What gets inserted at the cursor when this template is picked."
        }
      )
    ] }),
    /* @__PURE__ */ c("div", { style: y.actions, children: [
      /* @__PURE__ */ o("button", { type: "button", onClick: n, disabled: f, style: y.buttonSecondary, children: "Cancel" }),
      /* @__PURE__ */ o("button", { type: "button", onClick: T, disabled: f || !r.trim(), style: y.buttonPrimary, children: f ? "Saving…" : "Save" })
    ] })
  ] });
}
const y = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    padding: 16,
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 8,
    background: "var(--nim-bg, #1a1a1a)"
  },
  heading: { margin: 0 },
  label: { display: "flex", flexDirection: "column", gap: 4, fontSize: 13, color: "var(--nim-text-muted, #aaa)" },
  input: {
    padding: "6px 8px",
    background: "var(--nim-bg-secondary, #2a2a2a)",
    color: "var(--nim-text, #f0f0f0)",
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 4,
    font: "inherit"
  },
  actions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 },
  buttonPrimary: {
    padding: "6px 14px",
    background: "var(--nim-accent, #4a8eff)",
    color: "var(--nim-accent-text, white)",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  },
  buttonSecondary: {
    padding: "6px 14px",
    background: "transparent",
    color: "var(--nim-text, #f0f0f0)",
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  }
};
function te(e) {
  const [t, n] = h(null), [r, i] = h({ kind: "list" }), [p, u] = h(null), s = L(async () => {
    n(await C());
  }, []);
  k(() => {
    s();
  }, [s]);
  const b = async (l) => {
    const f = await M(l);
    n(f), i({ kind: "list" });
  }, w = async (l) => {
    const f = await q(l);
    n(f), u(null);
  };
  return t === null ? /* @__PURE__ */ o("div", { style: { padding: 24, opacity: 0.7 }, children: "Loading templates…" }) : r.kind === "editing" ? /* @__PURE__ */ o("div", { style: d.container, children: /* @__PURE__ */ o(
    ee,
    {
      initial: r.template,
      onSave: b,
      onCancel: () => i({ kind: "list" })
    }
  ) }) : /* @__PURE__ */ c("div", { style: d.container, children: [
    /* @__PURE__ */ c("div", { style: d.header, children: [
      /* @__PURE__ */ c("div", { children: [
        /* @__PURE__ */ o("h2", { style: d.title, children: "Templates" }),
        /* @__PURE__ */ c("p", { style: d.subtitle, children: [
          "Per-workspace. Stored as JSON in ",
          /* @__PURE__ */ o("code", { children: S }),
          "."
        ] })
      ] }),
      /* @__PURE__ */ o(
        "button",
        {
          type: "button",
          onClick: () => i({ kind: "editing", template: null }),
          style: d.buttonPrimary,
          children: "+ New template"
        }
      )
    ] }),
    t.length === 0 ? /* @__PURE__ */ o(
      ne,
      {
        onCreate: () => i({ kind: "editing", template: null }),
        onSeed: async () => {
          const l = (/* @__PURE__ */ new Date()).toISOString(), f = [
            {
              id: crypto.randomUUID(),
              name: "Meeting notes",
              description: "Standard scaffold for a meeting",
              content: `# Meeting notes

Attendees:
- 

Agenda:
- 

Notes:
- 

Action items:
- [ ] 
`,
              keywords: ["meeting", "notes"],
              createdAt: l,
              updatedAt: l
            },
            {
              id: crypto.randomUUID(),
              name: "Daily standup",
              description: "Yesterday / today / blockers",
              content: `## Standup

**Yesterday:** 

**Today:** 

**Blockers:** 
`,
              keywords: ["standup", "daily"],
              createdAt: l,
              updatedAt: l
            }
          ];
          for (const g of f)
            await M(g);
          await s();
        }
      }
    ) : /* @__PURE__ */ o("ul", { style: d.list, children: t.map((l) => /* @__PURE__ */ c("li", { style: d.row, children: [
      /* @__PURE__ */ c("div", { style: { flex: 1, minWidth: 0 }, children: [
        /* @__PURE__ */ o("div", { style: d.rowName, children: l.name }),
        l.description && /* @__PURE__ */ o("div", { style: d.rowDescription, children: l.description }),
        /* @__PURE__ */ c("div", { style: d.rowMeta, children: [
          "Updated ",
          re(l.updatedAt)
        ] })
      ] }),
      /* @__PURE__ */ c("div", { style: d.rowActions, children: [
        /* @__PURE__ */ o(
          "button",
          {
            type: "button",
            onClick: () => i({ kind: "editing", template: l }),
            style: d.buttonSecondary,
            children: "Edit"
          }
        ),
        p === l.id ? /* @__PURE__ */ c(F, { children: [
          /* @__PURE__ */ o("button", { type: "button", onClick: () => w(l.id), style: d.buttonDanger, children: "Confirm delete" }),
          /* @__PURE__ */ o("button", { type: "button", onClick: () => u(null), style: d.buttonSecondary, children: "Cancel" })
        ] }) : /* @__PURE__ */ o("button", { type: "button", onClick: () => u(l.id), style: d.buttonSecondary, children: "Delete" })
      ] })
    ] }, l.id)) })
  ] });
}
function ne({ onCreate: e, onSeed: t }) {
  return /* @__PURE__ */ c("div", { style: d.emptyState, children: [
    /* @__PURE__ */ o("p", { style: { margin: 0 }, children: "No templates in this workspace yet." }),
    /* @__PURE__ */ c("div", { style: { display: "flex", gap: 8, marginTop: 12 }, children: [
      /* @__PURE__ */ o("button", { type: "button", onClick: e, style: d.buttonPrimary, children: "Create your first template" }),
      /* @__PURE__ */ o("button", { type: "button", onClick: t, style: d.buttonSecondary, children: "Seed example templates" })
    ] })
  ] });
}
function re(e) {
  try {
    return new Date(e).toLocaleString();
  } catch {
    return e;
  }
}
const d = {
  container: { display: "flex", flexDirection: "column", gap: 16, padding: 24, color: "var(--nim-text, #f0f0f0)" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 },
  title: { margin: 0, fontSize: 18 },
  subtitle: { margin: "4px 0 0 0", fontSize: 13, color: "var(--nim-text-muted, #aaa)" },
  list: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 12,
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 6,
    background: "var(--nim-bg-secondary, #1f1f1f)"
  },
  rowName: { fontWeight: 600 },
  rowDescription: { fontSize: 13, color: "var(--nim-text-muted, #aaa)", marginTop: 2 },
  rowMeta: { fontSize: 11, color: "var(--nim-text-muted, #888)", marginTop: 4 },
  rowActions: { display: "flex", gap: 6, flexShrink: 0 },
  buttonPrimary: {
    padding: "6px 14px",
    background: "var(--nim-accent, #4a8eff)",
    color: "var(--nim-accent-text, white)",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  },
  buttonSecondary: {
    padding: "6px 12px",
    background: "transparent",
    color: "var(--nim-text, #f0f0f0)",
    border: "1px solid var(--nim-border, #444)",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  },
  buttonDanger: {
    padding: "6px 12px",
    background: "var(--nim-error, #d04545)",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    font: "inherit"
  },
  emptyState: {
    padding: 24,
    border: "1px dashed var(--nim-border, #444)",
    borderRadius: 8,
    textAlign: "center",
    color: "var(--nim-text-muted, #aaa)"
  }
}, de = {
  TemplatePickerMenuHost: G
}, ce = {
  TemplatesSettingsPanel: te
};
function pe(e) {
  W(e.services), console.log("[Templates] activated");
}
function ue() {
  console.log("[Templates] deactivated");
}
export {
  pe as activate,
  ue as deactivate,
  de as hostComponents,
  ce as settingsPanel,
  le as slashCommandHandlers
};
//# sourceMappingURL=index.js.map
