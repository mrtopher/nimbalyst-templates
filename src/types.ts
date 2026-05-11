export interface StoredTemplate {
  id: string;
  name: string;
  description?: string;
  content: string;
  keywords?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplatesFile {
  schemaVersion: 1;
  templates: StoredTemplate[];
}

export const TEMPLATES_FILE_PATH = 'nimbalyst-local/templates.json';
export const CURRENT_SCHEMA_VERSION = 1 as const;
