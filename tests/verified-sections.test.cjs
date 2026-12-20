'use strict';

const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { startBrowser, openStore, state, eventually, response } = require('./fixture.cjs');

let runtime;
before(async () => { runtime = await startBrowser(); });
after(async () => { if (runtime) await runtime.close(); });

function browserTest(name, body) {
  test(name, { timeout: 20000 }, async () => {
    const stores = [];
    const open = async options => {
      const store = await openStore(runtime, options);
      stores.push(store);
      return store;
    };
    try { await body(open); } finally { for (const store of stores.reverse()) await store.close(); }
  });
}

const GREEN = 'אומת ואושר על ידי אוצריא';
const RED = 'תוכן תורני שנכתב בבינה מלאכותית ולא אומת';
const NOTICE = 'הרחבות אלה אינן חלק מאוצריא: הן פותחו בידי מפתחים עצמאיים, והאחריות עליהן מוטלת על מפתחיהן. התקנת הרחבות רבות עלולה לפגוע בנוחות השימוש — התקינו רק את מה שאתם צריכים.';

// p1–p6 verified; every third plugin declares AI-written Torah content.
// p1 and p4 are verified + AI (green only), p7, p10, … are independent + AI (red).
function markCatalog(host, verifiedCount = 6) {
  host.catalog.forEach((plugin, index) => {
    plugin.isVerified = index < verifiedCount;
    plugin.aiTorahContent = index % 3 === 0;
  });
}

// A server that implements ?section= on store-home, as in the shared contract.
function sectionServer(host, url) {
  if (!url.pathname.endsWith('/store-home') || !url.searchParams.get('section')) return null;
  host.sectionRequests = (host.sectionRequests || 0) + 1;
  if (host.failSectionHome) return response({}, 500);
  const verified = url.searchParams.get('section') === 'verified';
  const ids = host.catalog.filter(p => (p.isVerified === true) === verified).map(p => ({ id: p.id }));
  const category = slug => ({
    slug, name: slug === 'reading' ? 'קריאה' : 'כלים', showOnHome: true, description: 'Fixture category',
    pluginCount: ids.length, plugins: ids.slice(0, 6),
  });
  return response({
    featured: verified ? ids.slice(0, 3) : [],
    categories: [category('reading'), category('tools')],
    totalPublicPlugins: ids.length,
  });
}

const newServer = (extra = {}) => ({
  prepare(host) { markCatalog(host, extra.verifiedCount); },
  route(url) { return sectionServer(this, url); },
  ...extra,
});

const titles = page => page.locator('#app-content .card-title-text:visible').allTextContents();
const dots = (page, kind) => page.locator(`#app-content .card .trust-dot.${kind}:visible`);
const selectedTab = page => page.locator('#section-bar [role="tab"][aria-selected="true"]').getAttribute('data-section');

browserTest('an old server without isVerified keeps the store unchanged: no tabs, dots or section requests', async open => {
  const store = await open();
  await store.ready();
  assert.equal(await store.page.locator('#section-bar').isVisible(), false);
  assert.equal(await store.page.locator('#section-intro').isVisible(), false);
  assert.equal(await store.page.locator('.trust-dot').count(), 0);
  assert.equal(store.host.calls.filter(c => c.method === 'network.fetchStream' && /section=/.test(c.args.url)).length, 0);
  await store.page.locator('.cat-chip[data-key="all"]').click();
  assert.equal((await titles(store.page)).length, 36);
});

browserTest('verified tab is first and selected by default, shows only verified plugins with green dots', async open => {
  const store = await open(newServer());
  await store.ready();
  const tabs = store.page.locator('#section-bar [role="tab"]');
  assert.deepEqual(await tabs.allTextContents(), ['תוספים', 'הרחבות']);
  assert.equal(await store.page.locator('#section-bar [role="tablist"]').count(), 1);
  assert.equal(await selectedTab(store.page), 'verified');
  // The catalogue is always fetched whole (updates need every plugin); only the home is per tab.
  const urls = store.host.calls.filter(c => c.method === 'network.fetchStream').map(c => c.args.url);
  assert.ok(urls.some(u => /\/api\/plugins\?appVersion=/.test(u)));
  assert.ok(urls.some(u => /store-home\?section=verified/.test(u)));

  assert.match(await store.page.locator('#section-intro').innerText(), /תוספים אלה פותחו על ידי מפתחים עצמאיים ללא קשר לאוצריא, אבל עברו בדיקה ואישור על ידי צוות אוצריא\./);
  assert.match(await store.page.locator('#section-intro .trust-legend').innerText(), new RegExp(GREEN));
  assert.equal(await store.page.locator('.section-notice').count(), 0);

  await store.page.locator('.cat-chip[data-key="all"]').click();
  assert.deepEqual((await titles(store.page)).sort(), ['Plugin 01', 'Plugin 02', 'Plugin 03', 'Plugin 04', 'Plugin 05', 'Plugin 06']);
  assert.equal(await dots(store.page, 'is-verified').count(), 6);
  assert.equal(await dots(store.page, 'is-ai').count(), 0, 'verified wins over AI content');
  const dot = dots(store.page, 'is-verified').first();
  assert.equal(await dot.getAttribute('title'), GREEN);
  assert.equal(await dot.getAttribute('aria-label'), GREEN);
  assert.equal(await dot.getAttribute('role'), 'img');
  assert.match(await store.page.locator('#plugin-count').innerText(), /^6 /);
  // Category counts come from the per-tab home.
  assert.match(await store.page.locator('.cat-chip[data-key="cat:reading"]').innerText(), /\(6\)/);
});

browserTest('independent tab shows the fixed notice, red dots only for AI Torah content, and its legend', async open => {
  const store = await open(newServer());
  await store.ready();
  await store.page.locator('#section-tab-independent').click();
  assert.equal(await selectedTab(store.page), 'independent');
  assert.equal(await store.page.locator('.section-notice').innerText(), NOTICE);
  assert.match(await store.page.locator('#section-intro .trust-legend').innerText(), new RegExp(RED));
  // No curated featured row in this tab, but category rows exist on its home.
  assert.equal(await store.page.locator('#home').isVisible(), true);
  await store.page.locator('.cat-chip[data-key="all"]').click();
  const names = await titles(store.page);
  assert.equal(names.length, 30);
  assert.ok(!names.includes('Plugin 01'));
  // p7, p10, … p34: ten independent plugins declare AI content
  assert.equal(await dots(store.page, 'is-ai').count(), 10);
  assert.equal(await dots(store.page, 'is-verified').count(), 0);
  const red = dots(store.page, 'is-ai').first();
  assert.equal(await red.getAttribute('title'), RED);
  assert.equal(await red.getAttribute('aria-label'), RED);
  assert.equal(store.host.sectionRequests, 2);
  // Both homes are cached now: switching back and forth still swaps the counts
  await store.page.locator('#section-tab-verified').click();
  assert.match(await store.page.locator('.cat-chip[data-key="cat:reading"]').innerText(), /\(6\)/);
  await store.page.locator('#section-tab-independent').click();
  assert.match(await store.page.locator('.cat-chip[data-key="cat:reading"]').innerText(), /\(30\)/);
  assert.match(await store.page.locator('.cat-chip[data-key="all"]').innerText(), /\(30\)/);
  assert.equal(store.host.sectionRequests, 2);
});

browserTest('tabs are keyboard operable with roving tabindex and aria-selected', async open => {
  const store = await open(newServer());
  await store.ready();
  const verified = store.page.locator('#section-tab-verified');
  const independent = store.page.locator('#section-tab-independent');
  assert.equal(await verified.getAttribute('tabindex'), '0');
  assert.equal(await independent.getAttribute('tabindex'), '-1');
  await verified.focus();
  // RTL: the next tab is to the left
  await store.page.keyboard.press('ArrowLeft');
  await eventually(async () => assert.equal(await selectedTab(store.page), 'independent'));
  assert.equal(await store.page.evaluate(() => document.activeElement.id), 'section-tab-independent');
  assert.equal(await independent.getAttribute('tabindex'), '0');
  assert.equal(await verified.getAttribute('aria-selected'), 'false');
  await store.page.keyboard.press('ArrowLeft');   // wraps around
  await eventually(async () => assert.equal(await selectedTab(store.page), 'verified'));
  await store.page.keyboard.press('End');
  await eventually(async () => assert.equal(await selectedTab(store.page), 'independent'));
  await store.page.keyboard.press('Home');
  await eventually(async () => assert.equal(await selectedTab(store.page), 'verified'));
  await store.page.keyboard.press('ArrowRight');
  await eventually(async () => assert.equal(await selectedTab(store.page), 'independent'));
});

browserTest('the tab survives category, detail and back, and the detail page marks the plugin', async open => {
  const store = await open(newServer());
  await store.ready();
  await store.page.locator('#section-tab-independent').click();
  await store.page.locator('.cat-chip[data-key="cat:reading"]').click();
  await store.saved(saved => saved.view.slug === 'reading' && saved.section === 'independent');
  assert.equal((await titles(store.page)).length, 30);

  await store.page.locator('#grid .card-link', { hasText: 'Plugin 07' }).click();
  assert.equal(await store.page.locator('#section-bar').isVisible(), false);
  assert.match(await store.page.locator('.detail-badges').innerText(), new RegExp(RED));
  assert.equal(await store.page.locator('.detail-trust-note').innerText(), NOTICE);
  await store.page.locator('#back-btn').click();
  assert.equal(await selectedTab(store.page), 'independent');
  assert.equal(await store.page.locator('.cat-chip.active').getAttribute('data-key'), 'cat:reading');

  await store.page.locator('#section-tab-verified').click();
  await store.page.locator('#grid .card-link', { hasText: 'Plugin 04' }).click();
  assert.match(await store.page.locator('.detail-badges').innerText(), new RegExp(GREEN));
  assert.doesNotMatch(await store.page.locator('.detail-badges').innerText(), new RegExp(RED));
  assert.equal(await store.page.locator('.detail-trust-note').count(), 0);
});

browserTest('the tab is part of the restore snapshot; snapshots without it restore the default tab', async open => {
  const first = await open(newServer());
  await first.ready();
  await first.page.locator('#section-tab-independent').click();
  const snapshot = await first.saved(saved => saved.section === 'independent');

  const recreated = await open(newServer({ restore: snapshot }));
  await recreated.saved(saved => saved.section === 'independent');
  assert.equal(await selectedTab(recreated.page), 'independent');
  assert.equal(await recreated.page.locator('.section-notice').isVisible(), true);

  const legacy = state();   // saved by 2.14.x, before sections existed
  const old = await open(newServer({ restore: legacy }));
  await old.saved(saved => saved.section === 'verified');
  assert.equal(await selectedTab(old.page), 'verified');

  const invalid = await open(newServer({ restore: state({ section: 'everything' }) }));
  await invalid.ready();
  assert.equal(await selectedTab(invalid.page), 'verified');
});

browserTest('search stays within the tab and offers the matches from the other tab', async open => {
  const store = await open(newServer());
  await store.ready();
  await store.page.locator('#search').fill('Plugin 1');   // Plugin 10–19: all independent
  await eventually(async () => assert.match(await store.page.locator('#view-title').innerText(), /אין תוצאות עבור/));
  assert.equal(await store.page.locator('#grid .card').count(), 0);
  const hint = store.page.locator('.section-hint');
  assert.match(await hint.innerText(), /10 תוצאות ב„הרחבות"/);
  await hint.click();
  assert.equal(await selectedTab(store.page), 'independent');
  await eventually(async () => assert.equal(await store.page.locator('#grid .card').count(), 10));
  assert.equal(await store.page.locator('#search').inputValue(), 'Plugin 1');
});

browserTest('an empty verified tab explains itself and leads to the independent tab', async open => {
  const store = await open(newServer({ verifiedCount: 0 }));
  // ready() expects a list or a home; this tab has neither
  await store.page.locator('#empty:not(.hidden)').waitFor();
  await store.page.locator('#refresh-btn:not(.spinning)').waitFor();
  assert.equal(await selectedTab(store.page), 'verified');
  assert.equal(await store.page.locator('#empty').isVisible(), true);
  assert.equal(await store.page.locator('#empty-title').innerText(), 'עדיין אין תוספים מאומתים');
  await store.page.locator('#empty-action').click();
  assert.equal(await selectedTab(store.page), 'independent');
  // The verified tab fell back to the list only because it had no home; this tab has one.
  await eventually(async () => assert.equal(await store.page.locator('#home').isVisible(), true));
  assert.equal(await store.page.locator('#empty').isVisible(), false);
  // An empty search in a non-empty tab keeps the ordinary message
  await store.page.locator('#search').fill('no such plugin');
  await eventually(async () => assert.equal(await store.page.locator('#empty-title').innerText(), 'לא נמצאו תוספים'));
  assert.equal(await store.page.locator('#empty-action').isVisible(), false);
});

browserTest('a failed per-tab home falls back to client-side filtering without category counts', async open => {
  const store = await open(newServer({ failSectionHome: true }));
  await store.ready();
  assert.equal(await store.page.locator('#home').isVisible(), true);
  const homeNames = await titles(store.page);
  assert.ok(homeNames.length > 0);
  assert.ok(homeNames.every(name => Number(name.slice(-2)) <= 6), homeNames.join());
  assert.doesNotMatch(await store.page.locator('.cat-chip[data-key="cat:reading"]').innerText(), /\(/);
  assert.match(await store.page.locator('.cat-chip[data-key="all"]').innerText(), /\(6\)/);
  await store.page.locator('#section-tab-independent').click();
  await store.page.locator('.cat-chip[data-key="cat:tools"]').click();
  await eventually(async () => assert.equal((await titles(store.page)).length, 30));
});

browserTest('a plugin without the fields on a new server counts as independent; updates still cover every tab', async open => {
  const store = await open(newServer({
    installed: [{ pluginId: 'fixture.plugin2', name: 'Plugin 02', version: '1.0.0' },
      { pluginId: 'fixture.plugin20', name: 'Plugin 20', version: '1.0.0' }],
    prepare(host) {
      markCatalog(host);
      delete host.catalog[1].isVerified;   // Plugin 02: field missing
    },
  }));
  await store.ready();
  await store.page.locator('#updates-close').click();
  await store.page.locator('.cat-chip[data-key="all"]').click();
  assert.ok(!(await titles(store.page)).includes('Plugin 02'));
  await store.page.locator('#section-tab-independent').click();
  await store.page.locator('.cat-chip[data-key="all"]').click();
  assert.ok((await titles(store.page)).includes('Plugin 02'));
});

browserTest('English locale translates tabs, notice and dot labels', async open => {
  const store = await open(newServer());
  await store.ready();
  await store.page.evaluate(() => window.dispatchEvent(new CustomEvent('settings.changed', {
    detail: { key: 'key-settings-language', newValue: 'en' },
  })));
  await eventually(async () => assert.equal(await store.page.locator('html').getAttribute('lang'), 'en'));
  assert.deepEqual(await store.page.locator('#section-bar [role="tab"]').allTextContents(), ['Plugins', 'Extensions']);
  assert.equal(await store.page.locator('#section-bar [role="tablist"]').getAttribute('aria-label'), 'Plugin type');
  assert.equal(await dots(store.page, 'is-verified').first().getAttribute('title'), 'Verified and approved by Otzaria');
  await store.page.locator('#section-tab-independent').click();
  assert.match(await store.page.locator('.section-notice').innerText(), /^These extensions are not part of Otzaria/);
  await store.page.locator('.cat-chip[data-key="all"]').click();
  assert.equal(await dots(store.page, 'is-ai').first().getAttribute('aria-label'), 'Torah content written by AI and not verified');
});
