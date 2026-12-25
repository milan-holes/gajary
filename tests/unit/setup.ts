/**
 * The game code runs here without a browser. Only what is touched while a module loads or a texture is painted gets a stand-in.
 */
const nothing = (): unknown => new Proxy(() => nothing(), { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : nothing()), set: () => true });
const canvas = () => ({ width: 0, height: 0, style: {}, getContext: () => nothing() });

const store = new Map<string, string>();
Object.assign(globalThis, {
  Image: class { public src = ''; },
  window: { addEventListener: () => undefined },
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  document: { createElement: canvas, documentElement: { lang: 'sk' }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener: () => undefined },
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  },
});
