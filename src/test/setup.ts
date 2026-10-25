// An in-memory IndexedDB so the real repository and store run unchanged under test.
import "fake-indexeddb/auto";

// Browser APIs that jsdom doesn't implement. Only installed for component tests (jsdom).
if (typeof window !== "undefined") {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;

  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // jsdom has no layout, so every element reports "not rendered". The focus trap uses
  // getClientRects() to skip hidden controls; pretend everything is visible.
  Object.defineProperty(HTMLElement.prototype, "getClientRects", {
    configurable: true,
    value: () => [{}] as unknown as DOMRectList,
  });
}
