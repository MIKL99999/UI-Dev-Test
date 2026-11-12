/**
 * Runs before every test file. jsdom has no layout engine and does not
 * implement ResizeObserver, which the resizable panels need to mount.
 */
class ResizeObserverStub implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ResizeObserverStub;
