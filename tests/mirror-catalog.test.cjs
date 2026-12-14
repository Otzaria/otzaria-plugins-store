'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startBrowser, openStore, eventually, MIRROR_KEY } = require('./fixture.cjs');

const sourceRoot = process.env.STORE_SOURCE_ROOT || path.resolve(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(sourceRoot, 'offline-mirror.js'), 'utf8'), context);
const Mirror = context.window.StoreOfflineMirror;
const plain = value => JSON.parse(JSON.stringify(value));

function plugin(id, extra = {}) {
  return {
    id, manifestId: `mirror.${id}`, name: id, version: '1.0.0', status: 'stable',
    localFile: { path: `files/${id}/plugin.otzplugin`, size: 8 },
    ...extra,
  };
}

test('catalog preserves platform declarations and per-build installation restrictions', () => {
  const raw = plugin('restricted', {
    platforms: ['windows', 'linux', null, 5],
    hasService: true,
    supportsDirectInstall: true,
    versions: [
      { version: '2.0.0', compatibleWith: '0.9.99', supportsDirectInstall: true },
      { version: '1.0.0', compatibleWith: '0.9.90', supportsDirectInstall: false },
    ],
    localFiles: {
      '2.0.0': { path: 'files/restricted/plugin-2.otzplugin', size: 20 },
      '1.0.0': { path: 'files/restricted/plugin-1.otzplugin', size: 10 },
    },
  });
  const before = JSON.stringify(raw);
  const [result] = plain(Mirror.toStorePlugins({ plugins: [raw] }, 'mirror/plugins'));
  assert.deepEqual(result.platforms, ['windows', 'linux']);
  assert.equal(result.hasService, true);
  assert.equal(result.supportsDirectInstall, true);
  assert.deepEqual(result.versions.map(v => [v.version, v.supportsDirectInstall]), [
    ['2.0.0', true], ['1.0.0', false],
  ]);
  assert.equal(result.versions[1].compatibleWith, '0.9.90');
  assert.equal(JSON.stringify(raw), before);

  const legacy = plain(Mirror.toStorePlugins({ plugins: [plugin('unspecified'), plugin('all', { platforms: [] })] }, ''));
  assert.equal('platforms' in legacy[0], false);
  assert.deepEqual(legacy[1].platforms, []);
});

test('catalog preserves installation restrictions in the legacy single-file format', () => {
  const [result] = plain(Mirror.toStorePlugins({ plugins: [plugin('service', {
    hasService: true,
    supportsDirectInstall: false,
    requiresNetwork: true,
    compatibleWith: '0.9.98.1',
    maxAppVersion: '0.9.99',
  })] }, 'Data'));
  assert.equal(result.hasService, true);
  assert.equal(result.supportsDirectInstall, false);
  assert.equal(result.versions[0].supportsDirectInstall, false);
  assert.equal(result.versions[0].requiresNetwork, true);
  assert.equal(result.versions[0].compatibleWith, '0.9.98.1');
  assert.equal(result.versions[0].maxAppVersion, '0.9.99');
  assert.equal(result.versions[0].downloadUrl, 'mirror:Data|files/service/plugin.otzplugin');
});

test('catalog honors an explicit exclusion even if cached file metadata remains', () => {
  const result = plain(Mirror.toStorePlugins({ plugins: [
    plugin('excluded', { filteredOut: true }),
    plugin('included', { filteredOut: false }),
  ] }, ''));
  assert.deepEqual(result.map(p => p.id), ['included']);
});

test('catalog skips malformed file paths and incomplete rows without losing valid plugins', () => {
  const result = plain(Mirror.toStorePlugins({ plugins: [
    null, false, {}, { name: 'missing identifier' },
    plugin('malformed', { localFile: { path: 'files/broken\0.otzplugin' } }),
    plugin('missing', { localFile: null, versions: [{ version: '1.0.0' }] }),
    plugin('valid', { image: 'files/broken\0.png', screenshots: ['files/valid/one.png', 'files/broken\0.png'] }),
  ] }, ''));
  assert.equal(Mirror.isSafeRelative('files/broken\0.otzplugin'), false);
  assert.deepEqual(result.map(p => p.id), ['valid']);
  assert.equal(result[0].image, null);
  assert.deepEqual(result[0].screenshots, ['mirror:|files/valid/one.png']);
});

test('offline home counts and homeLimit use only versions compatible with this app', { timeout: 30000 }, async () => {
  const catalog = {
    plugins: [
      plugin('too-new', { compatibleWith: '0.9.99' }),
      plugin('expired', { maxAppVersion: '0.9.90' }),
      plugin('wrong-platform', { platforms: ['windows'] }),
      plugin('available', { name: 'Available plugin', compatibleWith: '0.9.90', platforms: ['linux'] }),
    ],
    categories: [
      { slug: 'mixed', name: 'Mixed category', showOnHome: true, homeLimit: 1,
        plugins: ['too-new', 'expired', 'wrong-platform', 'available'] },
      { slug: 'empty', name: 'Unavailable category', showOnHome: true, homeLimit: 1,
        plugins: ['too-new', 'expired', 'wrong-platform'] },
    ],
  };
  const runtime = await startBrowser();
  let store;
  try {
    store = await openStore(runtime, {
      offline: true,
      storage: { [MIRROR_KEY]: { folderToken: 'dir-fixture', name: 'USB' } },
      mirrorFiles: { 'catalog.json': JSON.stringify(catalog) },
    });
    await store.ready();
    const { page } = store;
    assert.equal(await page.locator('#home').isVisible(), true);
    assert.deepEqual(await page.locator('#home .card-title-text').allTextContents(), ['Available plugin']);
    assert.equal(await page.locator('.cat-chip[data-key="cat:empty"]').count(), 0);
    assert.match(await page.locator('.cat-chip[data-key="cat:mixed"]').innerText(), /1/);
    assert.match(await page.locator('.cat-chip[data-key="all"]').innerText(), /1/);
    const home = await page.evaluate(() => ({ total: storeHome.totalPublicPlugins,
      categories: storeHome.categories.map(c => ({ slug: c.slug, count: c.pluginCount, ids: c.plugins.map(p => p.id) })) }));
    assert.deepEqual(home, { total: 1, categories: [{ slug: 'mixed', count: 1, ids: ['available'] }] });
    await page.locator('.cat-chip[data-key="cat:mixed"]').click();
    await eventually(async () => assert.deepEqual(await page.locator('#grid .card-title-text').allTextContents(), ['Available plugin']));
  } finally {
    if (store) await store.close();
    await runtime.close();
  }
});
