const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const bundle = createDefaultPresentationConfig();
const port = Number(process.env.EF_WITNESS_PORT || 53854);
const origin = 'http://127.0.0.1:' + port;
const listing = {id:'1234567',name:'Fixture vehicle',description:'Exact fixture description',url:'https://example.invalid/fixture',
  images:['/media/listings/1234567/0'],detectedAt:1796000000000,isAvailable:true};
bundle.hero.autoRotate=false;
(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ configLoader:'runner', envFile:false, logLevel:'error', cacheDir:'node_modules/.vite-workspace-'+port,
    server:{ host:'127.0.0.1',port,strictPort:true,hmr:false } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
    const page = await browser.newPage({ viewport:{width:1850,height:1000},serviceWorkers:'block' });
    page.setDefaultTimeout(25000);
    const blocked=[], errors=[], priceReads=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().route('**/*',async route => {
      const request=route.request(), url = new URL(request.url());
      if (url.origin!==origin) return route.abort();
      if (!['GET','HEAD'].includes(request.method())) { blocked.push(url.pathname); return route.abort(); }
      if (url.pathname==='/api/session') return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Fixture'}}});
      if (url.pathname==='/api/admin/pages-editor') return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
      if (url.pathname==='/api/listing-prices') {
        priceReads.push(url.pathname);
        return route.fulfill({json:{prices:{[listing.id]:{currency:'USD',amount:123}}}});
      }
      if (url.pathname==='/media/listings/1234567/0') return route.fulfill({
        contentType:'image/png', body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/axQAAAAASUVORK5CYII=', 'base64'),
      });
      if (url.pathname==='/api/public/presentation') return route.fulfill({json:bundle});
      if (url.pathname === '/api/public/home-listings' || url.pathname === '/api/public/listings') return route.fulfill({json:{listings:[listing]}});
      if (url.pathname === '/api/public/heartbeat') return route.fulfill({json:{
        lastCheckedAt:1796000000000,lastSuccessAt:1796000000000,scheduledIntervalMs:600000,botStatus:'online',
        monitorHealth:{state:'healthy',label:'Verified'}}});
      if (url.pathname.startsWith('/api/')) return route.fulfill({json:{listings:[]}});
      return route.continue();
    });
    const go = (path='/admin/pages') => page.goto(origin+path, {waitUntil:'domcontentloaded'});
    const sections = page.getByRole('button',{name:'Page Sections',exact:true});
    const studio = page.getByRole('button',{name:'Visual Graph Studio',exact:true});
    await go(); await sections.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await studio.click();
    const frame=page.frameLocator('iframe[title^="Public page preview at"]');
    const home=frame.locator('[aria-label="Native Home page preview"]');
    await home.locator('main').waitFor();
    assert.equal(await home.getByText('Evaluation Clock',{exact:true}).count(),0);
    assert.equal(await home.getByText('Archive Snapshot',{exact:true}).count(),0);
    const disclosure = home.locator('[data-ef-native-selection="home-listings-card-metadata"]').first();
    await disclosure.focus();
    await disclosure.press('Enter');
    const remove = page.getByTitle('Delete (children salvaged cleanly)', { exact:true });
    await remove.click();
    await home.getByRole('button',{name:'View Metadata & Specs',exact:true}).waitFor({state:'detached'});
    const recoveryGraph = () => {
      const key = Object.keys(localStorage).find(key => key.startsWith('ef-studio-recovery-v4:123456789012345678:'));
      return key ? JSON.parse(localStorage.getItem(key)).graph : null;
    };
    await page.waitForFunction(() => {
      const key = Object.keys(localStorage).find(key => key.startsWith('ef-studio-recovery-v4:123456789012345678:'));
      return key && JSON.parse(localStorage.getItem(key)).graph.documents['doc-home'].nodes['home-listings-item-template'].props.homeReleaseHideMetadata === true;
    });
    const removedDraft = await page.evaluate(recoveryGraph);
    assert.equal(removedDraft.documents['doc-home'].nodes['home-listings-item-template'].props.homeReleaseHideMetadata,true);
    await page.getByRole('button',{name:'Undo: Delete Metadata & Specs disclosure',exact:true}).click();
    await home.getByRole('button',{name:'View Metadata & Specs',exact:true}).waitFor();
    assert.deepEqual(priceReads, [], 'public visitor preview must not request member prices');
    await page.locator('summary').filter({hasText:/^Preview scenarios$/}).click();
    await page.getByRole('button',{name:'Signed-in member',exact:true}).click();
    const price = home.locator('[data-ef-native-selection="home-listings-card-price"]').first();
    await price.focus();
    await price.press('Enter');
    await remove.click();
    await home.locator('[data-preview-region="vehicle-price"]').waitFor({state:'detached'});
    await home.getByRole('button',{name:'View Metadata & Specs',exact:true}).waitFor();
    await page.getByRole('button',{name:'Undo: Delete Member Store Price',exact:true}).click();
    await price.waitFor();
    await page.getByRole('button',{name:'Public visitor',exact:true}).click();
    await home.locator('[data-preview-region="vehicle-price"]').waitFor({state:'detached'});
    const headingCopy = await home.getByRole('heading',{level:1}).textContent();
    const region=home.locator('[data-preview-region="vehicle-images"] img').first();
    await region.waitFor().catch(async error => { console.error(await home.locator('main').innerText(), errors); throw error; });
    assert.equal(await region.evaluate(el=>getComputedStyle(el).objectFit),'cover');
    await page.locator('summary').filter({hasText:/^Home hero$/}).click();
    await page.getByLabel('Hero heading size',{exact:true}).selectOption('display');
    await home.getByRole('heading',{level:1}).waitFor();
    assert.equal(await home.getByRole('heading',{level:1}).textContent(),headingCopy);
    await page.locator('summary').filter({hasText:/^Home monitoring$/}).click();
    const monitor = page.getByLabel('Scheduled check label',{exact:true});
    await monitor.fill('Fixture next check');
    await monitor.press('Tab');
    await home.getByText('Fixture next check',{exact:true}).waitFor();
    await page.locator('summary').filter({hasText:/^Home release card appearance$/}).click();
    const fit = page.getByLabel('Vehicle image fit',{exact:true});
    await fit.selectOption('contain');
    await home.locator('[data-preview-region="vehicle-images"] img.object-contain').first().waitFor();
    assert.equal(await region.evaluate(el=>getComputedStyle(el).objectFit),'contain');
    await page.getByRole('button',{name:'Undo: Edit Home cards appearance',exact:true}).click();
    await home.locator('[data-preview-region="vehicle-images"] img.object-cover').first().waitFor();
    assert.equal(await region.evaluate(el=>getComputedStyle(el).objectFit),'cover');
    const draft = await page.evaluate(recoveryGraph);
    assert.equal(draft.documents['doc-home'].nodes['home-hero'].props.nativeHomeHero.fontSizePreset,'display');
    assert.equal(draft.documents['doc-home'].nodes['home-telemetry'].props.nativeHomeMonitoring.scheduledLabel,'Fixture next check');
    assert.deepEqual(blocked,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS native Home metadata and member-price removal and Undo, public price isolation, hero, monitoring, and image controls. No network writes.');
  } finally { await browser?.close(); server.httpServer?.closeAllConnections(); await server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
