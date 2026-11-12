/**
 * Runs before every test file. jsdom has no layout engine and does not
 * implement ResizeObserver, which the resizable panels need to mount, or
 * scrollIntoView, which the grid calls when it moves the focus.
 */
class ResizeObserverStub implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ResizeObserverStub;

// Only in jsdom: the data tests run in node, which has no Element.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView ??= () => {};
}
