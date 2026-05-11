import { useState } from 'react';
import type { StoredTemplate } from '../types';
import { newTemplate } from '../storage';

interface Props {
  initial: StoredTemplate | null;
  onSave: (template: StoredTemplate) => Promise<void>;
  onCancel: () => void;
}

export function TemplateEditor({ initial, onSave, onCancel }: Props): JSX.Element {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [keywords, setKeywords] = useState((initial?.keywords ?? []).join(', '));
  const [content, setContent] = useState(initial?.content ?? '');
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const base = initial ?? newTemplate();
      const next: StoredTemplate = {
        ...base,
        name: name.trim(),
        description: description.trim() || undefined,
        keywords: keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        content,
        updatedAt: new Date().toISOString(),
      };
      await onSave(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={styles.container}>
      <h3 style={styles.heading}>{initial ? 'Edit template' : 'New template'}</h3>

      <label style={styles.label}>
        Name
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          style={styles.input}
          placeholder="e.g. Meeting notes"
        />
      </label>

      <label style={styles.label}>
        Description (optional)
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={styles.input}
          placeholder="Short reminder of what this is for"
        />
      </label>

      <label style={styles.label}>
        Keywords (comma-separated, optional)
        <input
          type="text"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          style={styles.input}
          placeholder="standup, weekly, retro"
        />
      </label>

      <label style={styles.label}>
        Content
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={12}
          style={{ ...styles.input, fontFamily: 'var(--nim-font-mono, monospace)', resize: 'vertical' }}
          placeholder="What gets inserted at the cursor when this template is picked."
        />
      </label>

      <div style={styles.actions}>
        <button type="button" onClick={onCancel} disabled={busy} style={styles.buttonSecondary}>
          Cancel
        </button>
        <button type="button" onClick={handleSave} disabled={busy || !name.trim()} style={styles.buttonPrimary}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 16,
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 8,
    background: 'var(--nim-bg, #1a1a1a)',
  },
  heading: { margin: 0 },
  label: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, color: 'var(--nim-text-muted, #aaa)' },
  input: {
    padding: '6px 8px',
    background: 'var(--nim-bg-secondary, #2a2a2a)',
    color: 'var(--nim-text, #f0f0f0)',
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 4,
    font: 'inherit',
  },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  buttonPrimary: {
    padding: '6px 14px',
    background: 'var(--nim-accent, #4a8eff)',
    color: 'var(--nim-accent-text, white)',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    font: 'inherit',
  },
  buttonSecondary: {
    padding: '6px 14px',
    background: 'transparent',
    color: 'var(--nim-text, #f0f0f0)',
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 4,
    cursor: 'pointer',
    font: 'inherit',
  },
};
