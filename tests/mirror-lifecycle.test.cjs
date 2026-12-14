'use strict';

const test = require('node:test');
const { before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startBrowser, openStore, eventually, ok, fail, MIRROR_KEY, PIXEL } = require('./fixture.cjs');

const saved = { folderToken: 'dir-fixture', name: 'USB' };
const plugin = {
  id: 'one', manifestId: 'mirror.one', name: 'Mirror One', version: '1.0.0', status: 'stable',
  image: 'files/one/image.png', localFile: { path: 'files/one/plugin.otzplugin', size: 5 },
};
const files = () => ({
  'catalog.json': JSON.stringify({ plugins: [plugin] }),
  'files/one/image.png': '',
  'files/one/plugin.otzplugin': '',
});
const offline = (overrides = {}) => ({
  offline: true, storage: { [MIRROR_KEY]: { ...saved } }, mirrorFiles: files(), ...overrides,
});
const calls = (host, method) => host.calls.filter(call => call.method === method);
const revokedFolders = host => calls(host, 'fs.revokeFolder').map(call => call.args.folderToken);
const revokedFiles = host => calls(host, 'fs.revokeFile').map(call => call.args.token);

let runtime;
before(async () => { runtime = await startBrowser(); });
after(async () => { if (runtime) await runtime.close(); });

function browserTest(name, body) {
  test(name, { timeout: 30000 }, async () => {
    let store;
    const open = async options => (store = await openStore(runtime, options));
    try { await body(open); } finally { if (store) await store.close(); }
  });
}

browserTest('rejecting a new folder releases its catalogue and folder grants', async open => {
  const store = await open(offline({
    storage: {},
    mirrorFiles: { 'catalog.json': '{not a catalogue}' },
    pickResult: { cancelled: false, folderToken: saved.folderToken, name: 'Downloads' },
  }));
  const button = store.page.locator('#error .error-mirror');
  await button.click();
  await eventually(async () => assert.match(await button.innerText(), /לא נמצאו תוספים/));
  assert.equal(MIRROR_KEY in store.host.storage, false);
  assert.deepEqual(revokedFolders(store.host), [saved.folderToken]);
  assert.deepEqual(revokedFiles(store.host), ['file:catalog.json']);
  assert.equal(await button.isDisabled(), false);
});

browserTest('reselecting the active folder does not revoke it when validation fails', async open => {
  const store = await open(offline());
  await store.ready();
  store.host.mirrorFiles['catalog.json'] = 'not json';
  store.host.pickResult = { cancelled: false, ...saved };
  const button = store.page.locator('.mirror-change');
  await button.click();
  await eventually(async () => assert.match(await button.innerText(), /לא נמצאו תוספים/));
  assert.deepEqual(store.host.storage[MIRROR_KEY], saved);
  assert.deepEqual(revokedFolders(store.host), []);
  assert.deepEqual(revokedFiles(store.host), []);
  assert.equal(await store.page.locator('#grid .card').count(), 1);
});

browserTest('a rejected folder preference keeps the previous grant and releases the new one', async open => {
  const store = await open(offline());
  await store.ready();
  const next = { folderToken: 'dir-next', name: 'Next USB' };
  store.host.folderToken = next.folderToken;
  store.host.pickResult = { cancelled: false, ...next };
  const write = store.host.hold((method, args) => method === 'storage.set' && args.key === MIRROR_KEY);
  const button = store.page.locator('.mirror-change');
  await button.click();
  await eventually(() => assert.equal(write.seen, true));
  assert.deepEqual(revokedFolders(store.host), []);
  write.release(fail('error.io', 'Could not save preference'));
  await eventually(async () => assert.match(await button.innerText(), /לא ניתן לשמור/));
  assert.deepEqual(store.host.storage[MIRROR_KEY], saved);
  assert.deepEqual(revokedFolders(store.host), [next.folderToken]);
  assert.equal(await store.page.locator('#mirror-banner').isVisible(), true);
});

browserTest('a rejected preference removal preserves the active folder and its handles', async open => {
  const store = await open(offline());
  await store.ready();
  const remove = store.host.hold((method, args) => method === 'storage.remove' && args.key === MIRROR_KEY);
  const button = store.page.locator('.mirror-forget');
  await button.click();
  await eventually(() => assert.equal(remove.seen, true));
  remove.release(fail('error.io', 'Could not remove preference'));
  await eventually(async () => assert.match(await button.innerText(), /לא ניתן לשמור/));
  assert.deepEqual(store.host.storage[MIRROR_KEY], saved);
  assert.deepEqual(revokedFolders(store.host), []);
  assert.deepEqual(revokedFiles(store.host), []);
  assert.equal(await button.isDisabled(), false);
});

browserTest('disconnect uses storage.remove and revokes both catalogue and image handles', async open => {
  const store = await open(offline());
  await store.ready();
  await eventually(async () => assert.equal(await store.page.locator('#grid .plugin-icon img').getAttribute('data-mirror-state'), 'ready'));
  await store.page.locator('.mirror-forget').click();
  await store.page.locator('#error:not(.hidden)').waitFor();
  assert.equal(MIRROR_KEY in store.host.storage, false);
  assert.equal(calls(store.host, 'storage.set').some(call => call.args.key === MIRROR_KEY && call.args.value === null), false);
  assert.deepEqual(revokedFolders(store.host), [saved.folderToken]);
  assert.deepEqual(revokedFiles(store.host).sort(), ['file:catalog.json', 'file:files/one/image.png']);
});

browserTest('a pending folder picker prevents overlapping actions and document discard', async open => {
  const store = await open(offline());
  await store.ready();
  await store.saved();
  const picker = store.host.hold(method => method === 'fs.pickUserFolder');
  await store.page.locator('.mirror-change').click();
  await eventually(() => assert.equal(picker.seen, true));
  assert.equal(store.host.eligible, false);
  assert.equal(await store.page.locator('.mirror-change').isDisabled(), true);
  assert.equal(await store.page.locator('.mirror-forget').isDisabled(), true);
  // A rerender may request another restore snapshot while the picker is open.
  await store.page.locator('#search').fill('One');
  assert.equal(store.host.eligible, false);
  assert.equal(calls(store.host, 'storage.remove').length, 0);
  picker.release(ok({ cancelled: true }));
  await eventually(async () => assert.equal(await store.page.locator('.mirror-change').isDisabled(), false));
  await store.saved(state => state.search === 'One');
  assert.equal(store.host.eligible, true);
  assert.equal(calls(store.host, 'fs.pickUserFolder').length, 1);
});

browserTest('an image handle arriving after disconnect is immediately revoked', async open => {
  let image;
  const store = await open(offline({
    prepare(host) { image = host.hold((method, args) => method === 'fs.openFolderFile' && args.path === 'files/one/image.png'); },
  }));
  await store.ready();
  await eventually(() => assert.equal(image.seen, true));
  await store.page.locator('.mirror-forget').click();
  await store.page.locator('#error:not(.hidden)').waitFor();
  image.release(ok({ token: 'late-image-token', url: PIXEL }));
  await eventually(() => assert.ok(revokedFiles(store.host).includes('late-image-token')));
  assert.deepEqual(revokedFolders(store.host), [saved.folderToken]);
  assert.equal(revokedFiles(store.host).filter(token => token === 'late-image-token').length, 1);
});

function screenshotFiles(count = 1) {
  const screenshots = Array.from({ length: count }, (_, i) => `files/one/screenshot-${i + 1}.png`);
  return {
    ...files(),
    'catalog.json': JSON.stringify({ plugins: [{ ...plugin, screenshots }] }),
    ...Object.fromEntries(screenshots.map(path => [path, ''])),
  };
}

browserTest('the lightbox resolves an offline image opened before its thumbnail is ready', async open => {
  let image;
  const store = await open(offline({
    mirrorFiles: screenshotFiles(),
    prepare(host) { image = host.hold((method, args) => method === 'fs.openFolderFile' && args.path.endsWith('screenshot-1.png')); },
  }));
  await store.ready();
  await store.page.locator('.card-link').click();
  await eventually(() => assert.equal(image.seen, true));
  await store.page.locator('.screenshot-thumb').click();
  const resolvedUrl = PIXEL + '#screenshot-one';
  image.release(ok({ token: 'screenshot-one', url: resolvedUrl }));
  await eventually(async () => assert.equal(await store.page.locator('#lightbox-img').getAttribute('src'), resolvedUrl));
  assert.equal(await store.page.locator('#lightbox').isVisible(), true);
});

browserTest('a late offline screenshot cannot replace the next selected image', async open => {
  let first, second;
  const store = await open(offline({
    mirrorFiles: screenshotFiles(2),
    prepare(host) {
      first = host.hold((method, args) => method === 'fs.openFolderFile' && args.path.endsWith('screenshot-1.png'));
      second = host.hold((method, args) => method === 'fs.openFolderFile' && args.path.endsWith('screenshot-2.png'));
    },
  }));
  await store.ready();
  await store.page.locator('.card-link').click();
  await eventually(() => assert.equal(first.seen && second.seen, true));
  await store.page.locator('.screenshot-thumb').first().click();
  await store.page.locator('#lightbox-next').click();
  second.release(ok({ token: 'screenshot-two', url: PIXEL + '#two' }));
  await eventually(async () => assert.equal(await store.page.locator('#lightbox-img').getAttribute('src'), PIXEL + '#two'));
  first.release(ok({ token: 'screenshot-one', url: PIXEL + '#one' }));
  await eventually(async () => assert.equal(await store.page.locator('.screenshot-thumb').first().getAttribute('src'), PIXEL + '#one'));
  assert.equal(await store.page.locator('#lightbox-img').getAttribute('src'), PIXEL + '#two');
  assert.equal(await store.page.locator('#lightbox-counter').innerText(), '2 / 2');
});

browserTest('closing the lightbox discards a pending image response', async open => {
  let image;
  const store = await open(offline({
    mirrorFiles: screenshotFiles(),
    prepare(host) { image = host.hold((method, args) => method === 'fs.openFolderFile' && args.path.endsWith('screenshot-1.png')); },
  }));
  await store.ready();
  await store.page.locator('.card-link').click();
  await eventually(() => assert.equal(image.seen, true));
  await store.page.locator('.screenshot-thumb').click();
  await store.page.locator('#lightbox-close').click();
  image.release(ok({ token: 'screenshot-one', url: PIXEL + '#one' }));
  await eventually(async () => assert.equal(await store.page.locator('.screenshot-thumb').getAttribute('src'), PIXEL + '#one'));
  assert.equal(await store.page.locator('#lightbox-img').getAttribute('src'), null);
  assert.equal(await store.page.locator('#lightbox').isVisible(), false);
});
