import { getServices } from './services';
import {
  CURRENT_SCHEMA_VERSION,
  TEMPLATES_FILE_PATH,
  type StoredTemplate,
  type TemplatesFile,
} from './types';

export async function loadTemplates(): Promise<StoredTemplate[]> {
  const { filesystem, ui } = getServices();

  if (!(await filesystem.fileExists(TEMPLATES_FILE_PATH))) {
    return [];
  }

  let raw: string;
  try {
    raw = await filesystem.readFile(TEMPLATES_FILE_PATH);
  } catch (err) {
    ui.showError(`Templates: failed to read ${TEMPLATES_FILE_PATH}: ${(err as Error).message}`);
    return [];
  }

  if (!raw.trim()) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    // Don't overwrite the corrupted file — preserve user data for manual recovery.
    ui.showError(`Templates: ${TEMPLATES_FILE_PATH} is not valid JSON. Fix it by hand or delete it to start fresh.`);
    return [];
  }

  if (!isTemplatesFile(parsed)) {
    ui.showError(`Templates: ${TEMPLATES_FILE_PATH} has an unrecognized shape (expected schemaVersion ${CURRENT_SCHEMA_VERSION}).`);
    return [];
  }

  return sortByUpdatedDesc(parsed.templates);
}

function sortByUpdatedDesc(list: StoredTemplate[]): StoredTemplate[] {
  return [...list].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}

export async function saveTemplates(templates: StoredTemplate[]): Promise<void> {
  const { filesystem } = getServices();
  const file: TemplatesFile = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    templates,
  };
  await filesystem.writeFile(TEMPLATES_FILE_PATH, JSON.stringify(file, null, 2) + '\n');
}

export async function upsertTemplate(template: StoredTemplate): Promise<StoredTemplate[]> {
  const list = await loadTemplates();
  const index = list.findIndex((t) => t.id === template.id);
  const next = index === -1 ? [...list, template] : list.map((t) => (t.id === template.id ? template : t));
  await saveTemplates(next);
  return sortByUpdatedDesc(next);
}

export async function deleteTemplate(id: string): Promise<StoredTemplate[]> {
  const list = await loadTemplates();
  const next = list.filter((t) => t.id !== id);
  if (next.length === list.length) return list;
  await saveTemplates(next);
  return sortByUpdatedDesc(next);
}

export function newTemplate(partial: Partial<StoredTemplate> = {}): StoredTemplate {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: '',
    content: '',
    ...partial,
    createdAt: partial.createdAt ?? now,
    updatedAt: now,
  };
}

function isTemplatesFile(value: unknown): value is TemplatesFile {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.schemaVersion !== CURRENT_SCHEMA_VERSION) return false;
  if (!Array.isArray(v.templates)) return false;
  return v.templates.every(isStoredTemplate);
}

function isStoredTemplate(value: unknown): value is StoredTemplate {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.content === 'string' &&
    typeof v.createdAt === 'string' &&
    typeof v.updatedAt === 'string'
  );
}
