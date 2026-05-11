import { useEffect, useMemo, useRef, useState } from 'react';
import { insertAtCursor } from '../insert';
import { setPickerOpener } from '../slashCommand';
import { loadTemplates } from '../storage';
import type { StoredTemplate } from '../types';

export function TemplatePickerMenuHost(): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<StoredTemplate[]>([]);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Register the slash-command opener. Opener is sync so the handler caller
  // doesn't end up with a floating promise; loading is done via the effect
  // below that fires when `open` transitions to true.
  useEffect(() => {
    setPickerOpener(() => {
      setQuery('');
      setActiveIndex(0);
      setOpen(true);
    });
    return () => setPickerOpener(null);
  }, []);

  // Re-load templates every time the picker opens — no in-memory cache means
  // edits in Settings show up immediately.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    loadTemplates()
      .then((list) => {
        if (!cancelled) setTemplates(list);
      })
      .catch((err) => {
        console.error('[Templates] failed to load templates for picker', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  // Close on click outside the dialog.
  useEffect(() => {
    if (!open) return;
    function onMouseDown(event: MouseEvent) {
      if (dialogRef.current && !dialogRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  const filtered = useMemo(() => filterTemplates(templates, query), [templates, query]);

  // Clamp active index whenever the filtered list shrinks.
  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, activeIndex]);

  if (!open) return null;

  const pick = (t: StoredTemplate) => {
    insertAtCursor(t.content);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const t = filtered[activeIndex];
      if (t) pick(t);
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label="Insert template"
      onKeyDown={onKeyDown}
      style={styles.dialog}
    >
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(0);
        }}
        placeholder="Search templates…"
        style={styles.search}
      />

      {loading ? (
        <div style={styles.empty}>Loading…</div>
      ) : filtered.length === 0 ? (
        <div style={styles.empty}>
          {templates.length === 0
            ? 'No templates in this workspace. Add some in Settings → Templates.'
            : 'No templates match.'}
        </div>
      ) : (
        <ul style={styles.list}>
          {filtered.map((t, i) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => pick(t)}
                onMouseEnter={() => setActiveIndex(i)}
                style={{
                  ...styles.row,
                  background: i === activeIndex ? 'var(--nim-bg-hover, #2a2a2a)' : 'transparent',
                }}
              >
                <div style={styles.rowName}>{t.name}</div>
                {t.description && <div style={styles.rowDescription}>{t.description}</div>}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div style={styles.hint}>↑↓ to navigate · Enter to insert · Esc to close</div>
    </div>
  );
}

function filterTemplates(list: StoredTemplate[], query: string): StoredTemplate[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((t) => {
    if (t.name.toLowerCase().includes(q)) return true;
    if (t.description?.toLowerCase().includes(q)) return true;
    return t.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false;
  });
}

const styles: Record<string, React.CSSProperties> = {
  dialog: {
    position: 'fixed',
    top: '20%',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 400,
    maxHeight: '60vh',
    display: 'flex',
    flexDirection: 'column',
    padding: 8,
    background: 'var(--nim-bg-secondary, #1e1e1e)',
    color: 'var(--nim-text, #f0f0f0)',
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 8,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
    zIndex: 10000,
  },
  search: {
    padding: '6px 10px',
    background: 'var(--nim-bg, #141414)',
    color: 'var(--nim-text, #f0f0f0)',
    border: '1px solid var(--nim-border, #444)',
    borderRadius: 4,
    font: 'inherit',
    marginBottom: 6,
  },
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    overflowY: 'auto',
    flex: 1,
  },
  row: {
    display: 'block',
    width: '100%',
    textAlign: 'left',
    padding: '6px 10px',
    background: 'transparent',
    color: 'inherit',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    font: 'inherit',
  },
  rowName: { fontWeight: 500 },
  rowDescription: { fontSize: 12, color: 'var(--nim-text-muted, #aaa)', marginTop: 2 },
  empty: { padding: '12px 10px', fontSize: 13, color: 'var(--nim-text-muted, #aaa)' },
  hint: { padding: '6px 10px', fontSize: 11, color: 'var(--nim-text-muted, #888)', borderTop: '1px solid var(--nim-border, #333)', marginTop: 4 },
};
