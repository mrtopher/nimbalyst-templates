import { useCallback, useEffect, useState } from 'react';
import type { SettingsPanelProps } from '@nimbalyst/extension-sdk';
import { deleteTemplate, loadTemplates, upsertTemplate } from '../storage';
import { TEMPLATES_FILE_PATH, type StoredTemplate } from '../types';
import { TemplateEditor } from './TemplateEditor';

type Mode =
  | { kind: 'list' }
  | { kind: 'editing'; template: StoredTemplate | null };

export function TemplatesSettingsPanel(_props: SettingsPanelProps): JSX.Element {
  const [templates, setTemplates] = useState<StoredTemplate[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setTemplates(await loadTemplates());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleSave = async (template: StoredTemplate) => {
    const next = await upsertTemplate(template);
    setTemplates(next);
    setMode({ kind: 'list' });
  };

  const handleDelete = async (id: string) => {
    const next = await deleteTemplate(id);
    setTemplates(next);
    setConfirmDelete(null);
  };

  if (templates === null) {
    return <div style={{ padding: 24, opacity: 0.7 }}>Loading templates…</div>;
  }

  if (mode.kind === 'editing') {
    return (
      <div style={styles.container}>
        <TemplateEditor
          initial={mode.template}
          onSave={handleSave}
          onCancel={() => setMode({ kind: 'list' })}
        />
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Templates</h2>
          <p style={styles.subtitle}>
            Per-workspace. Stored as JSON in <code>{TEMPLATES_FILE_PATH}</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMode({ kind: 'editing', template: null })}
          style={styles.buttonPrimary}
        >
          + New template
        </button>
      </div>

      {templates.length === 0 ? (
        <EmptyState
          onCreate={() => setMode({ kind: 'editing', template: null })}
          onSeed={async () => {
            const now = new Date().toISOString();
            const seeded: StoredTemplate[] = [
              {
                id: crypto.randomUUID(),
                name: 'Meeting notes',
                description: 'Standard scaffold for a meeting',
                content: '# Meeting notes\n\nAttendees:\n- \n\nAgenda:\n- \n\nNotes:\n- \n\nAction items:\n- [ ] \n',
                keywords: ['meeting', 'notes'],
                createdAt: now,
                updatedAt: now,
              },
              {
                id: crypto.randomUUID(),
                name: 'Daily standup',
                description: 'Yesterday / today / blockers',
                content: '## Standup\n\n**Yesterday:** \n\n**Today:** \n\n**Blockers:** \n',
                keywords: ['standup', 'daily'],
                createdAt: now,
                updatedAt: now,
              },
            ];
            for (const t of seeded) {
              await upsertTemplate(t);
            }
            await refresh();
          }}
        />
      ) : (
        <ul style={styles.list}>
          {templates.map((t) => (
            <li key={t.id} style={styles.row}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={styles.rowName}>{t.name}</div>
                {t.description && <div style={styles.rowDescription}>{t.description}</div>}
                <div style={styles.rowMeta}>Updated {formatTimestamp(t.updatedAt)}</div>
              </div>
              <div style={styles.rowActions}>
                <button
                  type="button"
                  onClick={() => setMode({ kind: 'editing', template: t })}
                  style={styles.buttonSecondary}
                >
                  Edit
                </button>
                {confirmDelete === t.id ? (
                  <>
                    <button type="button" onClick={() => handleDelete(t.id)} style={styles.buttonDanger}>
                      Confirm delete
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(null)} style={styles.buttonSecondary}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmDelete(t.id)} style={styles.buttonSecondary}>
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EmptyState({ onCreate, onSeed }: { onCreate: () => void; onSeed: () => void }): JSX.Element {
  return (
    <div style={styles.emptyState}>
      <p style={{ margin: 0 }}>No templates in this workspace yet.</p>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" onClick={onCreate} style={styles.buttonPrimary}>
          Create your first template
        </button>
        <button type="button" onClick={onSeed} style={styles.buttonSecondary}>
          Seed example templates
        </button>
      </div>
    </div>
  );
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', gap: 16, padding: 24, color: 'var(--nim-text, #f0f0f0)' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  title: { margin: 0, fontSize: 18 },
  subtitle: { margin: '4px 0 0 0', fontSize: 13, color: 'var(--nim-text-muted, #aaa)' },
  list: { listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 6,
    background: 'var(--nim-bg-secondary, #1f1f1f)',
  },
  rowName: { fontWeight: 600 },
  rowDescription: { fontSize: 13, color: 'var(--nim-text-muted, #aaa)', marginTop: 2 },
  rowMeta: { fontSize: 11, color: 'var(--nim-text-muted, #888)', marginTop: 4 },
  rowActions: { display: 'flex', gap: 6, flexShrink: 0 },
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
    padding: '6px 12px',
    background: 'transparent',
    color: 'var(--nim-text, #f0f0f0)',
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 4,
    cursor: 'pointer',
    font: 'inherit',
  },
  buttonDanger: {
    padding: '6px 12px',
    background: 'var(--nim-error, #d04545)',
    color: 'white',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    font: 'inherit',
  },
  emptyState: {
    padding: 24,
    border: '1px dashed var(--nim-border, #444)',
    borderRadius: 8,
    textAlign: 'center',
    color: 'var(--nim-text-muted, #aaa)',
  },
};
