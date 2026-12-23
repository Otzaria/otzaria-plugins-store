'use strict';

const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { startBrowser, openStore, eventually } = require('./fixture.cjs');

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

async function setHidden(page, hidden) {
  await page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

const installed = { pluginId: 'fixture.plugin1', name: 'Plugin 01', version: '1.2.0', enabled: true, showInTools: true, sourceType: 'packaged' };
const openButtons = page => page.locator('.open-btn[data-plugin-id="fixture.plugin1"]');
const installButtons = page => page.locator('button[data-url$="/api/plugins/p1/download"]');

// #8016: אוצריא אינה מודיעה לחנות כשתוסף מוסר בהגדרות. בלי קריאה חוזרת של
// plugin.listInstalled החנות המשיכה להציג "מותקן ✓ · פתיחה" לתוסף שאינו קיים.
browserTest('תוסף שהוסר באוצריא בזמן שהחנות פתוחה אינו מוצג עוד כמותקן', async open => {
  const store = await open({ installed: [installed] });
  const { page, host } = store;
  await store.ready();
  await eventually(async () => assert.ok(await openButtons(page).count() > 0));

  host.installed = [];
  await setHidden(page, true);
  await setHidden(page, false);
  await eventually(async () => {
    assert.equal(await openButtons(page).count(), 0);
    assert.ok(await installButtons(page).count() > 0);
  });
});

browserTest('תוסף שהותקן מחוץ לחנות מוצג כמותקן אחרי חזרה ללשונית', async open => {
  const store = await open({ installed: [] });
  const { page, host } = store;
  await store.ready();
  await eventually(async () => assert.ok(await installButtons(page).count() > 0));

  host.installed = [installed];
  await setHidden(page, true);
  await setHidden(page, false);
  await eventually(async () => assert.ok(await openButtons(page).count() > 0));
});

browserTest('חזרה ללשונית בלי שינוי ברשימת המותקנים אינה טוענת את הקטלוג מחדש', async open => {
  const store = await open({ installed: [installed] });
  const { page, host } = store;
  await store.ready();
  const catalogCalls = () => host.calls.filter(call =>
    call.method === 'network.fetchStream' && new URL(call.args.url).pathname === '/api/plugins').length;
  const before = catalogCalls();
  await setHidden(page, true);
  await setHidden(page, false);
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(catalogCalls(), before);
  assert.ok(await openButtons(page).count() > 0);
});

// ציור שדולג (התקנה רצה, או שהלשונית הוסתרה שוב באמצע הקריאה) אינו הולך לאיבוד:
// הרשימה החדשה כבר נקלטה, ולכן החזרה הבאה צריכה לצייר גם בלי שינוי נוסף.
browserTest('ציור שדולג בזמן התקנה רצה מתבצע בחזרה הבאה ללשונית', async open => {
  const store = await open({ installed: [installed] });
  const { page, host } = store;
  await store.ready();
  await eventually(async () => assert.ok(await openButtons(page).count() > 0));

  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<span class="btn-spinner" id="qa-spinner"></span>'));
  host.installed = [];
  await setHidden(page, true);
  await setHidden(page, false);
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.ok(await openButtons(page).count() > 0);

  await page.evaluate(() => document.getElementById('qa-spinner').remove());
  await setHidden(page, true);
  await setHidden(page, false);
  await eventually(async () => {
    assert.equal(await openButtons(page).count(), 0);
    assert.ok(await installButtons(page).count() > 0);
  });
});
