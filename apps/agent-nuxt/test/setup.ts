/**
 * Test environment polyfills.
 *
 * happy-dom omits a few browser APIs that reka-ui (used by @showcase/ui-vue's
 * Select) and Vue Flow touch during mount. They are irrelevant to assertions,
 * so lightweight no-op stubs keep component tests focused on behaviour.
 */
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

// happy-dom's `Node.prototype.nodeName` getter is an empty-string fallback and
// subclass getters do the real work. In browsers the base getter is polymorphic,
// and DOMPurify captures the getter from `Node.prototype` — without this shim
// every element appears to have an empty tag name, which silently defeats
// sanitization in tests (scripts would pass through). Delegate by nodeType like
// browsers do.
if (typeof Node !== 'undefined' && typeof document !== 'undefined') {
  const nodeProto = Node.prototype as Node & { nodeName: string };
  const current = Object.getOwnPropertyDescriptor(nodeProto, 'nodeName');
  if (typeof current?.get === 'function' && current.get.call(document.createElement('div')) === '') {
    Object.defineProperty(nodeProto, 'nodeName', {
      configurable: true,
      enumerable: current.enumerable,
      get(this: Node): string {
        switch (this.nodeType) {
          case 1:
            return (this as unknown as Element).tagName;
          case 3:
            return '#text';
          case 4:
            return '#cdata-section';
          case 7:
            return (this as unknown as ProcessingInstruction).target;
          case 8:
            return '#comment';
          case 9:
            return '#document';
          case 10:
            return (this as unknown as DocumentType).name;
          case 11:
            return '#document-fragment';
          default:
            return '';
        }
      },
    });
  }
}

// happy-dom's NodeIterator ignores the DOM spec's "pre-removing steps": once
// the node returned by `nextNode()` is removed from the tree, the next call
// returns `null`. DOMPurify removes disallowed elements while iterating, so
// without this shim sanitization silently stops after the first removed node
// (e.g. a `<script>`), leaving later attributes like `onerror` untouched.
// Walk a snapshot of the subtree instead; DOMPurify recognises nodes that are
// no longer attached (`parentNode === null`) and skips them, matching browsers.
interface RemovalSafeNodeIterator {
  root: Node;
  whatToShow: number;
  filter: NodeFilter | null;
  referenceNode: Node | null;
  pointerBeforeReferenceNode: boolean;
  nextNode(): Node | null;
  previousNode(): Node | null;
  detach(): void;
}

function createRemovalSafeNodeIterator(
  root: Node,
  whatToShow: number,
  filter: NodeFilter | null,
): RemovalSafeNodeIterator {
  const nodes: Node[] = [];
  const mask = whatToShow === 0 ? 0xffffffff : whatToShow;
  const accept = (node: Node): boolean => {
    const type = node.nodeType;
    if (type < 1 || type > 32) return false;
    if ((mask & (1 << (type - 1))) === 0) return false;
    if (!filter) return true;
    const result =
      typeof filter === 'function'
        ? (filter as unknown as (candidate: Node) => number)(node)
        : filter.acceptNode(node);
    return result === 1;
  };
  const visit = (node: Node): void => {
    if (accept(node)) nodes.push(node);
    for (let child = node.firstChild; child !== null; child = child.nextSibling) visit(child);
  };
  visit(root);

  let index = -1;
  const iterator: RemovalSafeNodeIterator = {
    root,
    whatToShow: mask,
    filter,
    referenceNode: null,
    pointerBeforeReferenceNode: false,
    nextNode(): Node | null {
      index += 1;
      const node = nodes[index] ?? null;
      if (node) iterator.referenceNode = node;
      return node;
    },
    previousNode(): Node | null {
      index -= 1;
      const node = index >= 0 ? (nodes[index] ?? null) : null;
      if (node) iterator.referenceNode = node;
      return node;
    },
    detach(): void {},
  };
  return iterator;
}

if (typeof document !== 'undefined') {
  // Resolve the prototype that actually owns `createNodeIterator` — happy-dom's
  // `Window.Document` binding is not the prototype in the document chain.
  type IteratorOwner = Document & { createNodeIterator: typeof document.createNodeIterator };
  let iteratorOwner: object | null = Object.getPrototypeOf(document);
  while (iteratorOwner && !Object.prototype.hasOwnProperty.call(iteratorOwner, 'createNodeIterator')) {
    iteratorOwner = Object.getPrototypeOf(iteratorOwner);
  }
  if (iteratorOwner) {
    const owner = iteratorOwner as IteratorOwner;
    const originalCreateNodeIterator = owner.createNodeIterator;
    const probeNeedsPatch = (): boolean => {
      try {
        const probeDoc = document.implementation.createHTMLDocument('iterator-probe');
        probeDoc.body.innerHTML = '<p>a</p><b>b</b><i>c</i>';
        const iterator = originalCreateNodeIterator.call(probeDoc, probeDoc.body, 0x1, null, false);
        const first = iterator.nextNode();
        const second = iterator.nextNode();
        if (!first || !second) return false;
        second.parentNode?.removeChild(second);
        return iterator.nextNode() === null;
      } catch {
        return false;
      }
    };
    if (probeNeedsPatch()) {
      owner.createNodeIterator = function patchedCreateNodeIterator(
        this: Document,
        root: Node,
        whatToShow = 0xffffffff,
        filter: NodeFilter | null = null,
      ): NodeIterator {
        return createRemovalSafeNodeIterator(root, whatToShow, filter) as unknown as NodeIterator;
      };
    }
  }
}

if (typeof Element !== 'undefined') {
  const proto = Element.prototype as Element & {
    scrollIntoView?: () => void;
    hasPointerCapture?: (pointerId: number) => boolean;
    setPointerCapture?: (pointerId: number) => void;
    releasePointerCapture?: (pointerId: number) => void;
  };
  if (typeof proto.scrollIntoView !== 'function') proto.scrollIntoView = () => undefined;
  if (typeof proto.hasPointerCapture !== 'function') proto.hasPointerCapture = () => false;
  if (typeof proto.setPointerCapture !== 'function') proto.setPointerCapture = () => undefined;
  if (typeof proto.releasePointerCapture !== 'function') proto.releasePointerCapture = () => undefined;
}
