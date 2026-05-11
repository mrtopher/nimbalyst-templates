import type { LexicalEditor } from 'lexical';

declare global {
  interface Window {
    __currentDocumentPath?: string;
    __editorRegistry?: {
      getEditor(path: string): { editor: LexicalEditor } | undefined;
    };
  }
}

export {};
