import {
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  createEditor,
  type LexicalEditor,
  type LexicalNode,
  type SerializedLexicalNode,
} from 'lexical';
import { $convertFromMarkdownString, TRANSFORMERS } from '@lexical/markdown';

interface SerializedElementNode extends SerializedLexicalNode {
  children?: SerializedLexicalNode[];
}

interface SerializedRoot {
  root?: {
    children?: SerializedLexicalNode[];
  };
}

// Insert markdown content at the user's cursor. We parse the markdown in a
// throwaway "headless" Lexical editor that registers the same node classes as
// the host editor, then JSON-round-trip the parsed children into the host's
// update context so the user sees real headings/lists/etc. instead of raw
// markdown characters. Host-injected globals (`__editorRegistry`,
// `__currentDocumentPath`) locate the active editor — pattern derived from
// the bundled datamodellm extension.
export function insertAtCursor(markdown: string): boolean {
  // Trim trailing whitespace/newlines so a template ending in "\n\n\n"
  // doesn't leave the cursor stranded in empty paragraphs.
  const trimmed = markdown.replace(/\s+$/, '');
  if (!trimmed) return false;

  const path = window.__currentDocumentPath;
  const editor = path ? window.__editorRegistry?.getEditor(path)?.editor : undefined;
  if (!editor) {
    console.warn('[Templates] No active editor; cannot insert template.');
    return false;
  }

  const parsedJSON = parseMarkdownToBlocks(trimmed, editor);
  if (parsedJSON.length === 0) return false;

  editor.update(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;

    const nodes: LexicalNode[] = [];
    for (const json of parsedJSON) {
      const node = $createNodeFromJSON(json, editor);
      if (node) nodes.push(node);
    }
    if (nodes.length === 0) return;

    // If the parsed result is exactly one paragraph, unwrap it so inline
    // content (e.g. "Hello **bold**") is inserted at the cursor without
    // introducing a paragraph break.
    if (nodes.length === 1) {
      const onlyNode = nodes[0];
      if (onlyNode && onlyNode.getType() === 'paragraph' && $isElementNode(onlyNode)) {
        const inlineChildren = onlyNode.getChildren();
        if (inlineChildren.length > 0) {
          selection.insertNodes(inlineChildren);
          return;
        }
      }
    }

    selection.insertNodes(nodes);
  });

  return true;
}

function parseMarkdownToBlocks(markdown: string, host: LexicalEditor): SerializedElementNode[] {
  // Share the host's node classes so the parsed JSON uses node types the host
  // also knows how to hydrate. `_nodes` is private but stable in practice.
  const hostNodes = Array.from(
    (host as unknown as { _nodes: Map<string, { klass: unknown }> })._nodes.values(),
  ).map((n) => n.klass);

  const parser = createEditor({
    namespace: 'templates-parser',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    nodes: hostNodes as any,
    onError: (err) => console.error('[Templates] parser error', err),
  });

  parser.update(
    () => {
      $convertFromMarkdownString(markdown, TRANSFORMERS);
    },
    { discrete: true },
  );

  // Use the editor-level state serializer (walks the tree and populates
  // each node's children) rather than per-node exportJSON (which returns
  // a flat node with `children: []`).
  const stateJSON = parser.getEditorState().toJSON() as unknown as SerializedRoot;
  return (stateJSON.root?.children ?? []) as SerializedElementNode[];
}

// Walks a serialized JSON subtree, instantiating each node via its class's
// importJSON in the active editor.update() context. The reconstructed nodes
// are transient (unattached) and can be passed to selection.insertNodes().
function $createNodeFromJSON(json: SerializedLexicalNode, editor: LexicalEditor): LexicalNode | null {
  const registry = (editor as unknown as { _nodes: Map<string, { klass: NodeClass }> })._nodes;
  const registered = registry.get(json.type);
  if (!registered || typeof registered.klass.importJSON !== 'function') {
    console.warn(`[Templates] unknown or non-deserializable node type: ${json.type}`);
    return null;
  }

  const node = registered.klass.importJSON(json);

  const childJSON = (json as SerializedElementNode).children;
  if (Array.isArray(childJSON) && $isElementNode(node)) {
    for (const c of childJSON) {
      const childNode = $createNodeFromJSON(c, editor);
      if (childNode) node.append(childNode);
    }
  }
  return node;
}

interface NodeClass {
  importJSON(json: SerializedLexicalNode): LexicalNode;
}
