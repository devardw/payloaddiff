// Run with Playwright installed outside the application directory.
const {chromium} = require('playwright');
const {strict: assert} = require('node:assert');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {readFileSync} = require('node:fs');
const {compare} = require('../engine');

async function testBrowser() {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push('Network request'); });
    await page.goto(pathToFileURL(resolve('index.html')).href);
    const rows = page.locator('tbody tr');
    assert.equal(await rows.count(),5);
    for (const width of [390,1280]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth));
    }
    for (const side of ['before','after']) {
      const chooser = page.waitForEvent('filechooser');
      await page.click('[data-side="'+side+'"]');
      await (await chooser).setFiles('examples/'+side+'.json');
      await page.waitForFunction(id=>document.getElementById(id).value.includes('ORD-'),side);
    }
    const findings = compare(require('../examples/before.json'),require('../examples/after.json'));
    async function download(selector) {
      const done = page.waitForEvent('download');
      await page.click(selector);
      return JSON.parse(readFileSync(await (await done).path(),'utf8'));
    }
    await page.selectOption('#filter','risk');
    assert.equal(await rows.count(),3);
    await rows.first().locator('input').check();
    await page.selectOption('#filter','added');
    assert.deepEqual(await download('#allow'),[findings[0]]);
    assert.deepEqual(await download('#save'),findings);
    await page.click('#swap');
    assert.ok(await page.isDisabled('#allow'));
    await page.fill('#before','{');
    await page.click('#run');
    assert.match(await page.innerText('#status'),/Invalid/);
    assert.ok(await page.isDisabled('#save'));
    await page.click('#clear');
    assert.equal(await rows.count(),0);
    await page.click('#demo');
    assert.equal(await rows.count(),5);
    assert.deepEqual(errors,[]);
    console.log('Browser checks passed');
  } finally { await browser.close(); }
}
testBrowser().catch(error=>{console.error(error);process.exitCode=1;});
