const CACHE_PREFIX = 'physical-';
const CACHE_NAME = 'physical-v3';
const SHELL_URL = '/';
// The list of hashed files this deployment precached. Files from older deployments are removed on activate,
// so the cache does not grow with every release.
const MANIFEST_URL = '/__sw-precache.json';
// Every font piece the current CSS names, whether or not it was fetched. Used to drop pieces of older builds.
const FONTS_URL = '/__sw-fonts.json';
// Written by the build (vite.config.ts): the first screen and the student screens, with their imports and CSS.
const PRECACHE_LIST_URL = '/sw-precache.json';
// Every screen of this deployment. Fetched only after the teacher presses "인터넷 없이 쓰기 준비".
const ALL_LIST_URL = '/sw-all.json';
// The activity screens. Fetched in the background once the teacher opens today's lesson or an activity list,
// so an activity opened for the first time still starts when the gym Wi-Fi drops.
const PLAYS_LIST_URL = '/sw-plays.json';
// Marks that this device keeps the activity screens, and names the files it kept. A new deployment then fetches its own on install.
const OFFLINE_PLAYS_URL = '/__sw-offline-plays';
// Marks that the teacher asked for every screen. A new deployment then fetches its whole list on install,
// so the gym keeps working offline after an update.
const OFFLINE_ALL_URL = '/__sw-offline-all';
// Every file name of the deployment this worker belongs to. Activating never removes these, whoever fetched them:
// the previous worker may still be fetching the new activity screens for a page while this one installs.
const DEPLOYED_URL = '/__sw-deployed.json';
// Font pieces carry a content hash in their name, so a cached copy never goes stale.
const HASHED_FONT = /^\/fonts\/[^/]+\.[0-9a-f]{8}\.woff2$/;
// The rare-letter pieces (-rest, -ks) are fetched only when a page draws one of their letters.
// Precaching them would add about 2 MB to every install, so they are cached on first use instead.
const LAZY_FONT = /^\/fonts\/[^/]+-(?:rest|ks)\.[0-9a-f]{8}\.woff2$/;

const assetDependencies = (source, parentUrl) => {
  const references = [
    // Pictures named in the scripts (the home picture, for one) are kept too, so the first screen is whole offline.
    ...[...source.matchAll(/["'`]((?:\.{1,2}\/|\/?assets\/|\/fonts\/|\/images\/)[^"'`<>]+?\.(?:js|css|woff2?|ttf|otf|webp|png|svg))["'`]/g)].map(match => match[1]),
    // A srcset lists several sizes in one string ("/images/a-900.webp 900w, /images/a-1600.webp 1600w"): keep each, or phones show a broken picture offline.
    ...[...source.matchAll(/(\/images\/[^"'`\s<>,]+\.(?:webp|png))\s+\d+w/g)].map(match => match[1]),
    ...[...source.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map(match => match[1].trim()),
  ];
  return references.map(reference => new URL(reference.startsWith('assets/') ? `/${reference}` : reference, parentUrl))
    .filter(url => url.origin === self.location.origin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/images/')));
};

const jsonResponse = value => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const shell = await fetch(SHELL_URL, { cache: 'no-cache' });
    if (!shell.ok) throw new Error('Unable to cache the application shell.');
    // Precache only the first screen and the student screens (join, lobby, group phone). The build writes
    // that list to /sw-precache.json. Other screens are cached the first time they are opened, so the first
    // visit on a phone does not pull the whole app (about 4 MB) over a shared classroom Wi-Fi.
    const html = await shell.clone().text();
    const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
      .map(match => new URL(match[1], self.location.origin))
      .filter(url => url.origin === self.location.origin && (url.pathname.startsWith('/assets/') || /\.(?:svg|png|webmanifest|json)$/.test(url.pathname)));
    try {
      const list = await fetch(PRECACHE_LIST_URL, { cache: 'no-cache' });
      if (list.ok && list.headers.get('Content-Type')?.includes('json')) {
        for (const file of await list.json()) if (typeof file === 'string') assets.push(new URL(file, self.location.origin));
      }
    } catch { /* Without the list, the HTML entry files are still cached. */ }
    const visited = new Set();
    const fonts = new Set();
    const cacheAsset = async (url) => {
      if (visited.has(url.href)) return;
      if (HASHED_FONT.test(url.pathname)) fonts.add(url.href);
      if (LAZY_FONT.test(url.pathname)) return;
      visited.add(url.href);
      const response = await fetch(url.href);
      if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) return;
      await cache.put(url.href, response.clone());
      // Follow fonts and pictures a stylesheet or script names, but not other scripts: an entry script names
      // every lazy screen, and following those is what used to download the whole app.
      if (/\.(?:js|css)$/.test(url.pathname)) {
        const dependencies = assetDependencies(await response.text(), url.href).filter(dep => !/\.(?:js|css)$/.test(dep.pathname));
        await Promise.all(dependencies.map(cacheAsset));
      }
    };
    await Promise.all(assets.map(cacheAsset));
    const kept = await cache.match(OFFLINE_ALL_URL) ? ALL_LIST_URL : await cache.match(OFFLINE_PLAYS_URL) ? PLAYS_LIST_URL : null;
    if (kept) {
      try {
        const list = await fetch(kept, { cache: 'no-cache' });
        if (list.ok && list.headers.get('Content-Type')?.includes('json')) {
          const files = (await list.json()).filter(file => typeof file === 'string').map(file => new URL(file, self.location.origin));
          for (let i = 0; i < files.length; i += 6) await Promise.all(files.slice(i, i + 6).map(url => cacheAsset(url).catch(() => {})));
          if (kept === PLAYS_LIST_URL) await cache.put(OFFLINE_PLAYS_URL, jsonResponse(files.map(url => url.pathname)));
        }
      } catch { /* The teacher can press the button again. */ }
    }
    try {
      const list = await fetch(ALL_LIST_URL, { cache: 'no-cache' });
      if (list.ok && list.headers.get('Content-Type')?.includes('json')) await cache.put(DEPLOYED_URL, jsonResponse(await list.json()));
      else await cache.delete(DEPLOYED_URL);
    } catch { await cache.delete(DEPLOYED_URL); /* Activating then keeps only what this worker fetched. */ }
    await cache.put(MANIFEST_URL, new Response(JSON.stringify([...visited]), { headers: { 'Content-Type': 'application/json' } }));
    await cache.put(FONTS_URL, new Response(JSON.stringify([...fonts]), { headers: { 'Content-Type': 'application/json' } }));
    // The new first screen goes in last: until its files are here, the previous one keeps working offline.
    await cache.put(SHELL_URL, shell.clone());
    await self.skipWaiting();
  })());
});

async function pruneOldAssets() {
  const cache = await caches.open(CACHE_NAME);
  const manifest = await cache.match(MANIFEST_URL);
  if (!manifest || typeof cache.keys !== 'function') return;
  const current = new Set(await manifest.json());
  const deployed = await cache.match(DEPLOYED_URL);
  for (const file of deployed ? await deployed.json() : []) if (typeof file === 'string') current.add(new URL(file, self.location.origin).href);
  const fontList = await cache.match(FONTS_URL);
  const fonts = fontList ? new Set(await fontList.json()) : null;
  const requests = await cache.keys();
  await Promise.all(requests.map(request => {
    const url = new URL(request.url, self.location.origin);
    if (url.pathname.startsWith('/assets/') && !current.has(url.href)) return cache.delete(request);
    // A font piece no longer named by the current CSS belongs to an older build.
    if (fonts && HASHED_FONT.test(url.pathname) && !fonts.has(url.href) && !current.has(url.href)) return cache.delete(request);
    return null;
  }));
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)));
    await pruneOldAssets().catch(() => {});
    await self.clients.claim();
  })());
});

// The page that registered this worker loaded its files before the worker was in control. The page sends
// their names once the worker is ready, so the screen the teacher or student opened first also works offline.
// "인터넷 없이 쓰기 준비": fetch every screen of this deployment and report progress to the page that asked.
// The same work with the shorter list keeps only the activity screens ("cache-plays").
async function cacheEverything(reply, listUrl = ALL_LIST_URL, markUrl = OFFLINE_ALL_URL, name = 'cache-all') {
  // The page waits only briefly for this first word: a worker of an older version does not know this request.
  reply({ type: `${name}-start` });
  const cache = await caches.open(CACHE_NAME);
  const list = await fetch(listUrl, { cache: 'no-cache' });
  if (!list.ok || !list.headers.get('Content-Type')?.includes('json')) throw new Error('No list');
  const files = (await list.json()).filter(file => typeof file === 'string' && file.startsWith('/assets/'));
  const manifest = await cache.match(MANIFEST_URL);
  const known = new Set(manifest ? await manifest.json() : []);
  let done = 0, failed = 0;
  const one = async (file) => {
    const url = new URL(file, self.location.origin);
    try {
      if (!(await cache.match(url.href))) {
        const response = await fetch(url.href);
        if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) throw new Error('Bad response');
        await cache.put(url.href, response);
      }
      known.add(url.href);
    } catch { failed += 1; }
    done += 1;
    reply({ type: `${name}-progress`, done, total: files.length });
  };
  for (let i = 0; i < files.length; i += 6) await Promise.all(files.slice(i, i + 6).map(one));
  await cache.put(MANIFEST_URL, new Response(JSON.stringify([...known]), { headers: { 'Content-Type': 'application/json' } }));
  if (!failed) await cache.put(markUrl, jsonResponse(files));
  reply({ type: `${name}-done`, total: files.length, failed });
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && (data.type === 'cache-all' || data.type === 'cache-plays')) {
    const port = event.ports && event.ports[0];
    const reply = message => { try { port ? port.postMessage(message) : event.source?.postMessage(message); } catch { /* The page closed. */ } };
    const work = data.type === 'cache-all' ? cacheEverything(reply) : cacheEverything(reply, PLAYS_LIST_URL, OFFLINE_PLAYS_URL, 'cache-plays');
    const task = work.catch(() => reply({ type: `${data.type}-done`, total: 0, failed: 1 }));
    if (typeof event.waitUntil === 'function') event.waitUntil(task);
    return;
  }
  if (!data || data.type !== 'cache-loaded' || !Array.isArray(data.urls)) return;
  const task = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const manifest = await cache.match(MANIFEST_URL);
    const known = new Set(manifest ? await manifest.json() : []);
    let added = false;
    for (const value of data.urls.slice(0, 300)) {
      if (typeof value !== 'string') continue;
      let url;
      try { url = new URL(value, self.location.origin); } catch { continue; }
      if (url.origin !== self.location.origin || url.search || !(url.pathname.startsWith('/assets/') || url.pathname.startsWith('/images/'))) continue;
      if (known.has(url.href) || await cache.match(url.href)) { if (!known.has(url.href)) { known.add(url.href); added = true; } continue; }
      try {
        const response = await fetch(url.href);
        if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) continue;
        await cache.put(url.href, response);
        known.add(url.href); added = true;
      } catch { /* Offline or the file is gone: it is fetched again on next use. */ }
    }
    if (added) await cache.put(MANIFEST_URL, new Response(JSON.stringify([...known]), { headers: { 'Content-Type': 'application/json' } }));
  })().catch(() => {});
  if (typeof event.waitUntil === 'function') event.waitUntil(task);
});

// The entry script names the build an HTML page belongs to.
const entryScript = html => /<script[^>]+src=["']([^"']+)["']/.exec(html)?.[1] ?? '';
// With the screens prepared, the cached first screen and its files belong together. The page of a newer
// deployment must not replace it before the new worker has fetched that deployment's files.
async function rememberShell(cache, response) {
  const cached = await cache.match(OFFLINE_ALL_URL) || await cache.match(OFFLINE_PLAYS_URL) ? await cache.match(SHELL_URL) : undefined;
  if (cached && entryScript(await cached.text()) !== entryScript(await response.clone().text())) return;
  await cache.put(SHELL_URL, response);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Live classroom data and third-party responses must never enter this cache.
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME).catch(() => null);
      try {
        const response = await fetch(event.request);
        if (response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
          if (cache) await rememberShell(cache, response.clone()).catch(() => {});
        }
        if (response.status < 500) return response;
      } catch { /* Use the most recently successful app shell while offline. */ }
      return (await cache?.match(SHELL_URL).catch(() => undefined)) ?? new Response('인터넷 연결을 확인한 후 다시 열어 주세요.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    })());
    return;
  }

  const isStaticAsset = url.pathname.startsWith('/assets/') || ['script', 'style', 'font', 'image'].includes(event.request.destination)
    || url.pathname === '/manifest.json';
  if (!isStaticAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    // Hashed Vite assets and hashed font pieces are immutable; other assets are refreshed online.
    const hashed = url.pathname.startsWith('/assets/') || HASHED_FONT.test(url.pathname);
    if (hashed) {
      // Precache requests lack the Origin header attached to module imports.
      // These public same-origin files have identical bytes for both requests.
      // A retry import adds ?retry=… to the same hashed file, so match it without the query string.
      const cached = await cache?.match(event.request, { ignoreVary: true, ignoreSearch: true }).catch(() => undefined);
      if (cached) return cached;
    }
    try {
      const response = await fetch(event.request);
      // Never store hashed files under a query string: ?retry= copies would pile up until the next deploy.
      if (response.ok && cache && !(hashed && url.search)) await cache.put(event.request, response.clone()).catch(() => {});
      if (response.status < 500) return response;
    } catch { /* Fall back to assets from this deployment only. */ }
    return (await cache?.match(event.request, { ignoreVary: true }).catch(() => undefined)) ?? new Response('', { status: 503 });
  })());
});
