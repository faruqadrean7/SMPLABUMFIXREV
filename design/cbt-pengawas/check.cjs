const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch();
  const file = pathToFileURL(__dirname + '/index.html').href;
  try {
    for (const viewport of [{width:390,height:844},{width:768,height:900},{width:1366,height:850}]) {
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      for (const route of ['monitor','persiapan','token','peserta','insiden','berita-acara']) {
        await page.goto(`${file}#${route}`);
        await page.waitForSelector('#main');
        assert(await page.locator('body').evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} overflow`);
        if (viewport.width === 1366 && ['monitor','persiapan','token'].includes(route)) await page.screenshot({path:`${__dirname}/${route}.png`,fullPage:true});
      }
      await page.goto(`${file}#monitor`);
      await page.locator('.student-row').first().click();
      await page.waitForSelector('#action-dialog[open]');
      await page.fill('#reason','Perlu verifikasi perangkat');
      await page.locator('[data-modal-action="unlock"]').click();
      await page.getByRole('button',{name:'Konfirmasi tindakan'}).click();
      await page.getByRole('button',{name:'Terputus'}).click();
      assert.equal(await page.locator('.student-row').count(),2);
      await page.getByRole('button',{name:'Terkunci'}).click();
      assert.equal(await page.locator('.student-row').count(),1);
      assert.deepEqual(errors,[]);
      console.log('CBT-RUST-01 pengawas OK',viewport.width);
      await page.close();
    }
  } finally { await browser.close(); }
})();
