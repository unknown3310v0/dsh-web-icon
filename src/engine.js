/**
 * Link-icon decoration engine.
 *
 * One engine decorates every supported DSH surface:
 * - chat flow (assistant Markdown links and web-search tool cards);
 * - WebBlock search/fetch cards even when rendered outside the chat flow;
 * - the right-sidebar Markdown file preview.
 *
 * The engine never touches session data. It keeps DSH's native <svg> glyph for
 * eligibility and layout measurement, but paints the loaded favicon on a
 * plugin-owned glyph element inserted beside it. Hiding the native icon in a
 * theme therefore no longer hides the favicon.
 */

export const ATTRIBUTE = 'data-dsh-web-icon';
export const FAVICON_VARIABLE = '--dsh-web-icon-favicon';
export const GLYPH_ATTRIBUTE = 'data-dsh-web-icon-glyph';

export const SURFACE_SELECTORS = [
  '[data-slot="conversation.chat.flow"]',
  '[data-slot="conversation.chat.node"]',
  '[data-web="search"]',
  '[data-web="fetch"]',
  '[data-document-preview="@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown"]',
];
export const SURFACE_SELECTOR = SURFACE_SELECTORS.join(', ');

export const DEFAULT_ICON_LOAD_TIMEOUT_MS = 1000;

const MIN_VALID_ICON_SIZE = 1;
const GOOGLE_PLACEHOLDER_SIZE = 16;
const DUCKDUCKGO_PLACEHOLDER_SIZE = 48;
const POSITIVE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;

function setTimer(view, callback, delay) {
  return typeof view?.setTimeout === 'function'
    ? view.setTimeout(callback, delay)
    : setTimeout(callback, delay);
}

function clearTimer(view, timer) {
  if (timer === null || timer === undefined) return;
  if (typeof view?.clearTimeout === 'function') view.clearTimeout(timer);
  else clearTimeout(timer);
}

function getURLImpl(view) {
  return view?.URL ?? globalThis.URL;
}

function getFetch(view) {
  if (typeof view?.fetch === 'function') return view.fetch.bind(view);
  if (typeof globalThis.fetch === 'function') return globalThis.fetch.bind(globalThis);
  return null;
}

function revokeObjectUrl(view, objectUrl) {
  const URLImpl = getURLImpl(view);
  if (URLImpl && typeof URLImpl.revokeObjectURL === 'function') {
    try {
      URLImpl.revokeObjectURL(objectUrl);
    } catch {
      // The URL may already be revoked.
    }
  }
}

function validateImage(image, placeholderSize) {
  const width = Number(image?.naturalWidth ?? 0);
  const height = Number(image?.naturalHeight ?? 0);
  if (width <= MIN_VALID_ICON_SIZE || height <= MIN_VALID_ICON_SIZE) {
    throw new Error('invalid icon size');
  }
  if (
    placeholderSize !== undefined
    && width === placeholderSize
    && height === placeholderSize
  ) {
    throw new Error('placeholder icon');
  }
}

function loadImageFromUrl(view, url, timeout) {
  const ImageCtor = view?.Image ?? globalThis.Image;
  if (typeof ImageCtor !== 'function') {
    return Promise.reject(new Error('image constructor is unavailable'));
  }
  return new Promise((resolve, reject) => {
    const image = new ImageCtor();
    let settled = false;
    let timer = null;
    const settle = (ok, value) => {
      if (settled) return;
      settled = true;
      clearTimer(view, timer);
      image.onload = null;
      image.onerror = null;
      if (ok) resolve(value);
      else reject(value);
    };
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => settle(true, image);
    image.onerror = () => settle(false, new Error('image load failed'));
    timer = setTimer(view, () => {
      settle(false, new Error('image load timed out'));
      try {
        image.src = '';
      } catch {
        // Ignore an image implementation that refuses cancellation.
      }
    }, timeout);
    image.src = url;
  });
}

async function loadIconHorse(view, target, timeout) {
  const fetchFn = getFetch(view);
  const URLImpl = getURLImpl(view);
  const AbortCtor = view?.AbortController ?? globalThis.AbortController;
  if (fetchFn === null) throw new Error('fetch is unavailable');
  if (!URLImpl || typeof URLImpl.createObjectURL !== 'function') {
    throw new Error('object URLs are unavailable');
  }

  const controller = typeof AbortCtor === 'function' ? new AbortCtor() : null;
  let abortTimer = null;
  if (controller !== null) {
    abortTimer = setTimer(view, () => {
      try {
        controller.abort();
      } catch {
        // Abort is best-effort.
      }
    }, timeout);
  }

  let objectUrl = null;
  try {
    const requestUrl = `https://icon.horse/icon/${encodeURIComponent(target.hostname)}`;
    const response = await fetchFn(requestUrl, {
      signal: controller?.signal,
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { accept: 'image/*' },
    });
    if (!response || !response.ok) throw new Error('icon.horse request failed');
    if (
      typeof response.headers?.get === 'function'
      && response.headers.get('x-icon-fallback') === 'true'
    ) {
      throw new Error('icon.horse returned its fallback');
    }
    const blob = await response.blob();
    if (!blob || !String(blob.type).startsWith('image/')) {
      throw new Error('icon.horse returned a non-image');
    }
    objectUrl = URLImpl.createObjectURL(blob);
    const image = await loadImageFromUrl(view, objectUrl, timeout);
    validateImage(image, undefined);
    return objectUrl;
  } catch (error) {
    if (objectUrl !== null) {
      revokeObjectUrl(view, objectUrl);
      objectUrl = null;
    }
    throw error;
  } finally {
    clearTimer(view, abortTimer);
  }
}

/**
 * Ordered icon sources. Each source resolves to a drawable URL; a rejected
 * source advances to the next entry. The site's own icon is tried first so
 * intranet sites and privacy-sensitive domains do not need a third party.
 */
export const ICON_SOURCES = [
  {
    id: 'site',
    async load(view, target, timeout) {
      const url = `${target.origin}/favicon.ico`;
      const image = await loadImageFromUrl(view, url, timeout);
      validateImage(image, undefined);
      return { url };
    },
  },
  {
    id: 'icon-horse',
    async load(view, target, timeout) {
      const objectUrl = await loadIconHorse(view, target, timeout);
      return { url: objectUrl, objectUrl };
    },
  },
  {
    id: 'duckduckgo',
    placeholderSize: DUCKDUCKGO_PLACEHOLDER_SIZE,
    async load(view, target, timeout) {
      const url = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(target.hostname)}.ico`;
      const image = await loadImageFromUrl(view, url, timeout);
      validateImage(image, DUCKDUCKGO_PLACEHOLDER_SIZE);
      return { url };
    },
  },
  {
    id: 'google',
    placeholderSize: GOOGLE_PLACEHOLDER_SIZE,
    async load(view, target, timeout) {
      const url = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(target.hostname)}`;
      const image = await loadImageFromUrl(view, url, timeout);
      validateImage(image, GOOGLE_PLACEHOLDER_SIZE);
      return { url };
    },
  },
];

function createIconLoader(view, options, ownedObjectUrls, isActive) {
  const timeout = Number.isFinite(options.iconLoadTimeout)
    ? Math.max(0, options.iconLoadTimeout)
    : DEFAULT_ICON_LOAD_TIMEOUT_MS;
  const sources = Array.isArray(options.sources) && options.sources.length > 0
    ? options.sources
    : ICON_SOURCES;
  const cache = new Map();

  function get(target) {
    const key = target.origin.toLowerCase();
    const now = Date.now();
    const cached = cache.get(key);
    if (cached !== undefined && (cached.pending || cached.expiresAt > now)) {
      return cached.promise;
    }

    const entry = { pending: true, expiresAt: 0, promise: null };
    entry.promise = (async () => {
      for (const source of sources) {
        if (typeof source?.load !== 'function') continue;
        try {
          const result = await source.load(view, { ...target }, timeout);
          if (result && typeof result.url === 'string' && result.url !== '') {
            if (result.objectUrl) {
              if (isActive()) ownedObjectUrls.add(result.objectUrl);
              else revokeObjectUrl(view, result.objectUrl);
            }
            return { status: 'ok', url: result.url, source: source.id ?? 'unknown' };
          }
        } catch {
          // Try the next source.
        }
      }
      return { status: 'failed' };
    })();

    entry.promise.then(
      (result) => {
        entry.pending = false;
        entry.expiresAt = Date.now() + (
          result.status === 'ok' ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS
        );
      },
      () => {
        entry.pending = false;
        entry.expiresAt = Date.now() + NEGATIVE_CACHE_TTL_MS;
      },
    );
    cache.set(key, entry);
    return entry.promise;
  }

  return {
    get,
    clear() {
      cache.clear();
    },
  };
}

export function installLinkIcons(doc = globalThis.document, options = {}) {
  const view = doc?.defaultView;
  const Observer = view?.MutationObserver;
  if (doc === undefined || doc === null || typeof Observer !== 'function') {
    throw new Error('dsh-web-icon: the browser DOM is unavailable');
  }

  const URLImpl = getURLImpl(view);
  if (typeof URLImpl !== 'function') {
    throw new Error('dsh-web-icon: URL is unavailable');
  }

  const ownedObjectUrls = new Set();
  const states = new WeakMap();
  const tracked = new Set();
  let disposed = false;
  let scanScheduled = false;
  const iconLoader = createIconLoader(view, options, ownedObjectUrls, () => !disposed);

  const IntersectionObserverCtor = view?.IntersectionObserver;
  const useLazyLoading = options.lazy !== false
    && typeof IntersectionObserverCtor === 'function';
  let intersectionObserver = null;
  if (useLazyLoading) {
    intersectionObserver = new IntersectionObserverCtor((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const anchor = entry.target;
        const state = states.get(anchor);
        if (state === undefined || state.status !== 'pending') {
          intersectionObserver?.unobserve(anchor);
          continue;
        }
        intersectionObserver?.unobserve(anchor);
        startLoad(anchor, state);
      }
    }, { rootMargin: '300px 0px' });
  }

  function readHref(anchor) {
    try {
      return typeof anchor.href === 'string' ? anchor.href : anchor.getAttribute('href');
    } catch {
      return anchor.getAttribute('href');
    }
  }

  function glyphOf(anchor) {
    for (const child of anchor.children) {
      if (child.getAttribute(GLYPH_ATTRIBUTE) !== null) return child;
    }
    return null;
  }

  function removeGlyph(anchor) {
    const glyph = glyphOf(anchor);
    if (glyph !== null) glyph.remove();
  }

  function copyNativeLayout(glyph, native) {
    if (typeof view?.getComputedStyle !== 'function') return;
    const style = view.getComputedStyle(native);
    if (style === null || style === undefined) return;
    for (const property of ['marginLeft', 'marginRight', 'verticalAlign', 'flex']) {
      const value = style[property];
      if (typeof value === 'string' && value !== '') {
        glyph.style[property] = value;
      }
    }
  }

  function ensureGlyph(anchor) {
    const existing = glyphOf(anchor);
    if (existing !== null) return existing;
    const native = anchor.firstElementChild;
    if (native === null || String(native.tagName).toLowerCase() !== 'svg') return null;
    const glyph = doc.createElement('span');
    glyph.setAttribute(GLYPH_ATTRIBUTE, '');
    glyph.setAttribute('aria-hidden', 'true');
    copyNativeLayout(glyph, native);
    anchor.insertBefore(glyph, native.nextSibling);
    return glyph;
  }

  function reset(anchor) {
    const state = states.get(anchor);
    if (state !== undefined) {
      intersectionObserver?.unobserve(anchor);
      states.delete(anchor);
    }
    tracked.delete(anchor);
    removeGlyph(anchor);
    anchor.removeAttribute(ATTRIBUTE);
    anchor.style.removeProperty(FAVICON_VARIABLE);
    if (anchor.getAttribute('style') === '') anchor.removeAttribute('style');
  }

  function markSkip(anchor) {
    anchor.setAttribute(ATTRIBUTE, 'skip');
    tracked.add(anchor);
  }

  function startLoad(anchor, state) {
    if (disposed || state.status !== 'pending' || state.started) return;
    state.started = true;
    iconLoader.get(state.target).then((result) => {
      if (disposed || states.get(anchor) !== state || state.status !== 'pending') return;
      if (!anchor.isConnected) return;
      if (readHref(anchor) !== state.href) return;
      if (result.status === 'ok') {
        const glyph = ensureGlyph(anchor);
        if (glyph === null) {
          state.status = 'failed';
          anchor.setAttribute(ATTRIBUTE, 'failed');
          return;
        }
        state.status = 'ok';
        anchor.style.setProperty(FAVICON_VARIABLE, `url("${result.url}")`);
        anchor.setAttribute(ATTRIBUTE, 'ok');
      } else {
        state.status = 'failed';
        removeGlyph(anchor);
        anchor.setAttribute(ATTRIBUTE, 'failed');
      }
    }).catch(() => {
      if (disposed || states.get(anchor) !== state || state.status !== 'pending') return;
      state.status = 'failed';
      removeGlyph(anchor);
      anchor.setAttribute(ATTRIBUTE, 'failed');
    });
  }

  function processAnchor(anchor) {
    if (states.has(anchor)) return;
    const rawHref = anchor.getAttribute('href');
    if (typeof rawHref !== 'string' || !/^https?:\/\//iu.test(rawHref)) {
      markSkip(anchor);
      return;
    }
    const href = readHref(anchor);
    if ((anchor.textContent ?? '').trim() === '') return;
    const firstChild = anchor.firstElementChild;
    if (firstChild === null || String(firstChild.tagName).toLowerCase() !== 'svg') {
      return;
    }
    let url;
    try {
      url = new URLImpl(href);
    } catch {
      markSkip(anchor);
      return;
    }
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.hostname === '') {
      markSkip(anchor);
      return;
    }

    const state = {
      status: 'pending',
      href,
      started: false,
      target: {
        hostname: url.hostname.toLowerCase(),
        origin: url.origin,
        href,
      },
    };
    states.set(anchor, state);
    tracked.add(anchor);
    anchor.setAttribute(ATTRIBUTE, 'pending');
    if (intersectionObserver !== null) intersectionObserver.observe(anchor);
    else startLoad(anchor, state);
  }

  function pruneDisconnected() {
    for (const anchor of tracked) {
      if (anchor.isConnected) continue;
      const state = states.get(anchor);
      if (state !== undefined) {
        intersectionObserver?.unobserve(anchor);
        states.delete(anchor);
      }
      tracked.delete(anchor);
    }
  }

  function scan() {
    if (disposed) return;
    pruneDisconnected();
    for (const root of doc.querySelectorAll(SURFACE_SELECTOR)) {
      for (const anchor of root.querySelectorAll('a[href]')) {
        const state = states.get(anchor);
        if (state !== undefined) {
          if (state.status === 'ok') ensureGlyph(anchor);
          continue;
        }
        if (anchor.getAttribute(ATTRIBUTE) === 'skip') continue;
        processAnchor(anchor);
      }
    }
  }

  function requestScan() {
    if (scanScheduled || disposed) return;
    scanScheduled = true;
    const run = () => {
      scanScheduled = false;
      if (!disposed) scan();
    };
    if (typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(run);
    else setTimer(view, run, 0);
  }

  function elementOf(node) {
    if (!node) return null;
    return node.nodeType === 1 ? node : (node.parentElement ?? null);
  }

  function isInsideSurface(node) {
    const element = elementOf(node);
    return element !== null
      && typeof element.closest === 'function'
      && element.closest(SURFACE_SELECTOR) !== null;
  }

  function containsSurface(node) {
    if (!node || node.nodeType !== 1) return false;
    if (typeof node.matches === 'function' && node.matches(SURFACE_SELECTOR)) return true;
    return typeof node.querySelector === 'function'
      && node.querySelector(SURFACE_SELECTOR) !== null;
  }

  const observer = new Observer((mutations) => {
    let needsScan = false;
    for (const mutation of mutations) {
      const target = mutation.target;
      if (mutation.type === 'attributes') {
        if (
          mutation.attributeName === 'href'
          && target?.nodeName === 'A'
          && (isInsideSurface(target) || containsSurface(target))
        ) {
          reset(target);
          needsScan = true;
        } else if (isInsideSurface(target) || containsSurface(target)) {
          needsScan = true;
        }
      } else if (mutation.type === 'childList') {
        if (isInsideSurface(target) || containsSurface(target)) {
          needsScan = true;
        } else {
          for (const node of mutation.addedNodes) {
            if (containsSurface(node)) {
              needsScan = true;
              break;
            }
          }
          if (!needsScan) {
            for (const node of mutation.removedNodes) {
              if (containsSurface(node)) {
                needsScan = true;
                break;
              }
            }
          }
        }
      }
      if (needsScan) break;
    }
    if (needsScan) requestScan();
  });

  observer.observe(doc.documentElement ?? doc.body ?? doc, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'data-slot', 'data-web', 'data-document-preview'],
  });

  scan();

  return function uninstall() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    intersectionObserver?.disconnect();
    for (const anchor of [...tracked]) {
      states.delete(anchor);
      removeGlyph(anchor);
      anchor.removeAttribute(ATTRIBUTE);
      anchor.style.removeProperty(FAVICON_VARIABLE);
      if (anchor.getAttribute('style') === '') anchor.removeAttribute('style');
    }
    for (const glyph of [...doc.querySelectorAll(`[${GLYPH_ATTRIBUTE}]`)]) glyph.remove();
    tracked.clear();
    iconLoader.clear();
    for (const objectUrl of ownedObjectUrls) revokeObjectUrl(view, objectUrl);
    ownedObjectUrls.clear();
  };
}
