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

// The catalog request fails with [message] until host.catalogFails is cleared.
function failingCatalog(message) {
  return host => {
    host.catalogFails = true;
    host.route = url => {
      if (url.pathname === '/api/plugins' && host.catalogFails) throw new Error(message);
      return null;
    };
  };
}

async function setHidden(page, hidden) {
  await page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

browserTest('timeout של אוצריא אינו מוצג כ"אין חיבור לאינטרנט"', async open => {
  const store = await open({ prepare: failingCatalog('Request timed out') });
  const { page } = store;
  await page.locator('#error:not(.hidden)').waitFor();
  assert.equal(await page.locator('#error.offline').count(), 0);
  assert.equal(await page.locator('#error .state-title').textContent(), 'השרת לא הגיב בזמן. נסו שוב בעוד רגע.');
  assert.equal(await page.locator('#error .error-retry').count(), 1);
});

browserTest('כשל שנמסר אחרי חזרה ללשונית שהוסתרה באמצע טעינה מנוסה שוב פעם אחת', async open => {
  let gate;
  const store = await open({
    prepare: host => {
      host.failuresLeft = 1;
      gate = host.hold((method, args) => method === 'network.fetchStream' && new URL(args.url).pathname === '/api/plugins');
      host.route = url => {
        if (url.pathname === '/api/plugins' && host.failuresLeft > 0) {
          host.failuresLeft--;
          throw new Error('Request timed out');
        }
        return null;
      };
    },
  });
  const { page, host } = store;
  await eventually(() => assert.ok(gate.seen));
  await setHidden(page, true);
  await setHidden(page, false);
  gate.release();
  await store.ready();
  assert.equal(host.failuresLeft, 0);
  assert.equal(await page.locator('#error.hidden').count(), 1);
});

browserTest('שגיאת socket עדיין מוצגת כ"אין חיבור לאינטרנט"', async open => {
  const store = await open({
    prepare: failingCatalog("ClientException with SocketException: Failed host lookup: 'otzaria.org'"),
  });
  const { page } = store;
  await page.locator('#error.offline:not(.hidden)').waitFor();
  assert.equal(await page.locator('#error .state-title').textContent(), 'אין חיבור לאינטרנט');
});

browserTest('חזרה ללשונית אחרי טעינה שנכשלה טוענת את החנות מחדש', async open => {
  const store = await open({ prepare: failingCatalog('Request timed out') });
  const { page, host } = store;
  await page.locator('#error:not(.hidden)').waitFor();
  await page.locator('#refresh-btn:not(.spinning)').waitFor();

  host.catalogFails = false;
  await setHidden(page, true);
  await setHidden(page, false);
  await store.ready();
  assert.equal(await page.locator('#error.hidden').count(), 1);

  // After a successful load, showing the tab again does not refetch the catalog.
  const catalogCalls = () => host.calls.filter(call =>
    call.method === 'network.fetchStream' && new URL(call.args.url).pathname === '/api/plugins').length;
  const before = catalogCalls();
  await setHidden(page, true);
  await setHidden(page, false);
  await new Promise(resolve => setTimeout(resolve, 200));
  await eventually(() => assert.equal(catalogCalls(), before));
});
