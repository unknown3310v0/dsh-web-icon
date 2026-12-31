import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  ATTRIBUTE,
  FAVICON_VARIABLE,
  GLYPH_ATTRIBUTE,
  ICON_SOURCES,
  installLinkIcons,
} from '../src/engine.js';
import { LINK_ICON_CSS } from '../src/style.js';

const MARKDOWN_PREVIEW_SELECTOR =
  '[data-document-preview="@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown"]';

function createDom(html) {
  return new JSDOM(`<!doctype html><body>${html}</body>`, {
    url: 'http://127.0.0.1:3080/',
    pretendToBeVisual: false,
  });
}

function flush(delay = 25) {
  return new Promise((resolve) => setTimeout(resolve, delay));
}

test('decorates every supported surface and shares one load per origin', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="chat1" href="https://alpha.example/doc"><svg></svg>alpha</a>
      <a id="chat2" href="https://alpha.example/other"><svg></svg>alpha 2</a>
    </div>
    <div data-slot="conversation.chat.flow">
      <a id="chat3" href="https://beta.example/"><svg></svg>beta</a>
    </div>
    <div data-slot="conversation.chat.flow">
      <div data-web="search">
        <a id="search" href="https://gamma.example/"><svg></svg>gamma</a>
      </div>
    </div>
    <div data-web="fetch">
      <a id="fetch" href="https://zeta.example/"><svg></svg>zeta</a>
    </div>
    <div ${MARKDOWN_PREVIEW_SELECTOR.slice(1, -1)}>
      <a id="preview" href="https://delta.example/"><svg></svg>delta</a>
    </div>
    <a id="outside" href="https://epsilon.example/"><svg></svg>epsilon</a>
  `);
  const document = dom.window.document;
  const calls = [];
  const sources = [{
    id: 'test',
    async load(_view, target) {
      calls.push(target.origin);
      return { url: `https://icons.test/${target.hostname}.png` };
    },
  }];
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources,
    iconLoadTimeout: 100,
  });
  await flush();

  for (const id of ['chat1', 'chat2', 'chat3', 'search', 'fetch', 'preview']) {
    const anchor = document.getElementById(id);
    assert.equal(anchor.getAttribute(ATTRIBUTE), 'ok', `${id} should be decorated`);
    assert.match(
      anchor.style.getPropertyValue(FAVICON_VARIABLE),
      /^url\("https:\/\/icons\.test\/.+\.png"\)$/,
      `${id} should expose its favicon variable`,
    );
    const glyph = anchor.querySelector(`[${GLYPH_ATTRIBUTE}]`);
    assert.ok(glyph, `${id} should have a plugin-owned glyph`);
    assert.equal(glyph.tagName, 'SPAN');
    assert.equal(glyph.getAttribute('aria-hidden'), 'true');
    assert.equal(anchor.firstElementChild.tagName.toLowerCase(), 'svg');
  }
  assert.equal(document.getElementById('outside').getAttribute(ATTRIBUTE), null);
  assert.deepEqual(calls.sort(), [
    'https://alpha.example',
    'https://beta.example',
    'https://delta.example',
    'https://gamma.example',
    'https://zeta.example',
  ]);

  uninstall();
  assert.equal(document.getElementById('chat1').getAttribute(ATTRIBUTE), null);
  assert.equal(document.getElementById('preview').style.getPropertyValue(FAVICON_VARIABLE), '');
  assert.equal(document.querySelector(`[${GLYPH_ATTRIBUTE}]`), null);
});

test('skips non-http links, empty labels, and links without the built-in glyph', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="relative" href="/file.ts"><svg></svg>file</a>
      <a id="mail" href="mailto:a@b.com"><svg></svg>mail</a>
      <a id="empty" href="https://empty.example/"><svg></svg></a>
      <a id="nosvg" href="https://nosvg.example/">no glyph</a>
    </div>
  `);
  const document = dom.window.document;
  const calls = [];
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load(_view, target) {
        calls.push(target.origin);
        return { url: 'https://icons.test/icon.png' };
      },
    }],
  });
  await flush();

  assert.equal(document.getElementById('relative').getAttribute(ATTRIBUTE), 'skip');
  assert.equal(document.getElementById('mail').getAttribute(ATTRIBUTE), 'skip');
  assert.equal(document.getElementById('nosvg').getAttribute(ATTRIBUTE), null);
  assert.equal(document.getElementById('empty').getAttribute(ATTRIBUTE), null);
  assert.deepEqual(calls, []);
  uninstall();
  assert.equal(document.getElementById('relative').getAttribute(ATTRIBUTE), null);
  assert.equal(document.getElementById('mail').getAttribute(ATTRIBUTE), null);
});

test('keeps the original glyph when every source fails', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="a" href="https://fail.example/"><svg></svg>fail</a>
    </div>
  `);
  const document = dom.window.document;
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load() {
        throw new Error('all sources failed');
      },
    }],
  });
  await flush();

  const anchor = document.getElementById('a');
  assert.equal(anchor.getAttribute(ATTRIBUTE), 'failed');
  assert.equal(anchor.style.getPropertyValue(FAVICON_VARIABLE), '');
  assert.ok(anchor.querySelector('svg'));
  assert.equal(anchor.querySelector(`[${GLYPH_ATTRIBUTE}]`), null);
  uninstall();
});

test('reloads after href changes', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="a" href="https://one.example/"><svg></svg>one</a>
    </div>
  `);
  const document = dom.window.document;
  const calls = [];
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load(_view, target) {
        calls.push(target.hostname);
        return { url: `https://icons.test/${target.hostname}.png` };
      },
    }],
  });
  await flush();

  const anchor = document.getElementById('a');
  assert.equal(anchor.getAttribute(ATTRIBUTE), 'ok');
  anchor.setAttribute('href', 'https://two.example/');
  await flush(40);

  assert.deepEqual(calls, ['one.example', 'two.example']);
  assert.equal(anchor.getAttribute(ATTRIBUTE), 'ok');
  assert.match(anchor.style.getPropertyValue(FAVICON_VARIABLE), /two\.example/);
  assert.equal(anchor.querySelectorAll(`[${GLYPH_ATTRIBUTE}]`).length, 1);
  uninstall();
});

test('picks up links inserted after activation and links that gain text and a glyph later', async () => {
  const dom = createDom('');
  const document = dom.window.document;
  const calls = [];
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load(_view, target) {
        calls.push(target.origin);
        return { url: `https://icons.test/${target.hostname}.png` };
      },
    }],
  });
  await flush();

  document.body.insertAdjacentHTML(
    'beforeend',
    '<div data-slot="conversation.chat.flow"><a id="late" href="https://late.example/"></a></div>',
  );
  await flush();
  const late = document.getElementById('late');
  assert.equal(late.getAttribute(ATTRIBUTE), null);
  assert.deepEqual(calls, []);

  late.innerHTML = '<svg></svg>late link';
  await flush();
  assert.equal(late.getAttribute(ATTRIBUTE), 'ok');
  assert.deepEqual(calls, ['https://late.example']);

  document.body.insertAdjacentHTML(
    'beforeend',
    '<div data-slot="conversation.chat.flow"><a id="inserted" href="https://inserted.example/"><svg></svg>inserted</a></div>',
  );
  await flush();
  assert.equal(document.getElementById('inserted').getAttribute(ATTRIBUTE), 'ok');
  uninstall();
});

test('recreates the plugin-owned glyph after host re-rendering removes it', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="a" href="https://rerender.example/"><svg></svg>re-render</a>
    </div>
  `);
  const document = dom.window.document;
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load() {
        return { url: 'https://icons.test/rerender.png' };
      },
    }],
  });
  await flush();

  const anchor = document.getElementById('a');
  const original = anchor.querySelector(`[${GLYPH_ATTRIBUTE}]`);
  assert.ok(original);

  original.remove();
  await flush(50);

  const restored = anchor.querySelector(`[${GLYPH_ATTRIBUTE}]`);
  assert.ok(restored, 'the glyph should be restored after removal');
  assert.notEqual(restored, original);
  assert.equal(anchor.querySelectorAll(`[${GLYPH_ATTRIBUTE}]`).length, 1);
  uninstall();
  assert.equal(anchor.querySelector(`[${GLYPH_ATTRIBUTE}]`), null);
});

test('copies the native icon layout onto the plugin-owned glyph', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="a" href="https://layout.example/"><svg style="margin-left: 3px; margin-right: 5px; vertical-align: -2px; flex: none"></svg>layout</a>
    </div>
  `);
  const document = dom.window.document;
  const uninstall = installLinkIcons(document, {
    lazy: false,
    sources: [{
      id: 'test',
      async load() {
        return { url: 'https://icons.test/layout.png' };
      },
    }],
  });
  await flush();

  const glyph = document.querySelector(`[${GLYPH_ATTRIBUTE}]`);
  assert.ok(glyph);
  assert.equal(glyph.style.marginLeft, '3px');
  assert.equal(glyph.style.marginRight, '5px');
  assert.equal(glyph.style.verticalAlign, '-2px');
  assert.equal(glyph.style.flex, '0 0 auto');
  uninstall();
});

test('waits for IntersectionObserver before loading icons', async () => {
  const dom = createDom(`
    <div data-slot="conversation.chat.flow">
      <a id="a" href="https://lazy.example/"><svg></svg>lazy</a>
    </div>
  `);
  const document = dom.window.document;
  const callbacks = [];
  const observed = [];
  dom.window.IntersectionObserver = class FakeIntersectionObserver {
    constructor(callback) {
      this.callback = callback;
      callbacks.push(callback);
    }

    observe(target) {
      observed.push(target);
    }

    unobserve(target) {
      const index = observed.indexOf(target);
      if (index >= 0) observed.splice(index, 1);
    }

    disconnect() {
      observed.length = 0;
    }
  };
  const calls = [];
  const uninstall = installLinkIcons(document, {
    sources: [{
      id: 'test',
      async load(_view, target) {
        calls.push(target.origin);
        return { url: 'https://icons.test/lazy.png' };
      },
    }],
  });
  await flush();

  const anchor = document.getElementById('a');
  assert.equal(anchor.getAttribute(ATTRIBUTE), 'pending');
  assert.ok(observed.includes(anchor));
  assert.deepEqual(calls, []);

  callbacks[0]([{ isIntersecting: true, target: anchor }]);
  await flush();
  assert.equal(anchor.getAttribute(ATTRIBUTE), 'ok');
  assert.deepEqual(calls, ['https://lazy.example']);
  uninstall();
});

test('source order, placeholder sizes, and stylesheet surfaces stay explicit', () => {
  assert.deepEqual(ICON_SOURCES.map((source) => source.id), [
    'site',
    'icon-horse',
    'duckduckgo',
    'google',
  ]);
  assert.equal(ICON_SOURCES.find((source) => source.id === 'duckduckgo').placeholderSize, 48);
  assert.equal(ICON_SOURCES.find((source) => source.id === 'google').placeholderSize, 16);

  for (const marker of [
    'data-slot="conversation.chat.flow"',
    'data-slot="conversation.chat.node"',
    'data-web="search"',
    'data-web="fetch"',
    'data-document-preview="@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown"',
    '> svg:first-child',
    '[data-dsh-web-icon-glyph]',
    'display: none !important',
    'display: inline-block !important',
    'visibility: visible !important',
    'opacity: 1 !important',
    'background-image: var(--dsh-web-icon-favicon)',
    'background-color: color-mix(',
    '@media (forced-colors: active)',
  ]) {
    assert.ok(LINK_ICON_CSS.includes(marker), `stylesheet should include ${marker}`);
  }
});

test('default sources reject placeholders and non-image fallbacks', async () => {
  const dom = createDom('');
  const view = dom.window;
  const target = {
    hostname: 'example.com',
    origin: 'https://example.com',
    href: 'https://example.com/',
  };

  const fakeImage = (behavior) => {
    view.Image = class FakeImage {
      constructor() {
        this.naturalWidth = 0;
        this.naturalHeight = 0;
        this.onload = null;
        this.onerror = null;
        this.decoding = '';
      }

      set src(value) {
        this._src = value;
        const result = behavior(value);
        view.setTimeout(() => {
          if (result.fail) {
            this.onerror?.();
            return;
          }
          this.naturalWidth = result.width;
          this.naturalHeight = result.height;
          this.onload?.();
        }, 0);
      }

      get src() {
        return this._src;
      }
    };
  };

  fakeImage(() => ({ fail: true }));
  await assert.rejects(ICON_SOURCES[0].load(view, target, 100));

  fakeImage(() => ({ width: 16, height: 16 }));
  await assert.rejects(ICON_SOURCES[3].load(view, target, 100), /placeholder icon/);

  fakeImage(() => ({ width: 32, height: 32 }));
  assert.ok((await ICON_SOURCES[3].load(view, target, 100)).url.includes('google.com'));

  fakeImage(() => ({ width: 48, height: 48 }));
  await assert.rejects(ICON_SOURCES[2].load(view, target, 100), /placeholder icon/);

  view.URL.createObjectURL = () => 'blob:test';
  view.URL.revokeObjectURL = () => {};
  view.fetch = async () => ({
    ok: true,
    headers: { get: (name) => (name === 'x-icon-fallback' ? 'true' : null) },
  });
  await assert.rejects(ICON_SOURCES[1].load(view, target, 100), /fallback/);
  dom.window.close();
});
