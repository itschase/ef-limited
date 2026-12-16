const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const bundle = createDefaultPresentationConfig();
const port = Number(process.env.EF_WITNESS_PORT || 53847);
const origin = 'http://127.0.0.1:' + port;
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
    const blocked=[];
    await page.context().route('**/*',async route => {
      const request=route.request(), url = new URL(request.url());
      if (url.origin!==origin) return route.abort();
      if (!['GET','HEAD'].includes(request.method())) { blocked.push(url.pathname); return route.abort(); }
      if (url.pathname==='/api/session') return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Fixture'}}});
      if (url.pathname==='/api/admin/pages-editor') return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
      if (url.pathname==='/api/public/presentation') return route.fulfill({json:bundle});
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
    const link = page.getByRole('link',{name:'Open live page in a new tab'});
    assert.equal(await link.getAttribute('href'),'/');
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    const saved = page.getByRole('link',{name:'Open saved draft preview in a new tab'});
    assert.equal(await saved.getAttribute('target'),'_blank');
    assert.equal(await saved.getAttribute('rel'),'noopener noreferrer');
    await go(await saved.getAttribute('href'));
    await page.getByText('Saved draft preview',{exact:true}).waitFor();
    await page.frameLocator('iframe[title^="Public page preview at"]').locator('main').waitFor();
    assert.equal(await page.getByRole('button',{name:/Publish|Save Graph Draft/}).count(),0);
    await go('/admin/pages?savedPreview=route-not-a-real-route');
    await page.getByText('No saved preview is available for this page.',{exact:true}).waitFor();
    await go();
    await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();

    await page.getByLabel('Show Home composition instead of the native page').check();
    await frame.getByText('Evaluation Clock',{exact:true}).waitFor();
    await page.getByLabel('Show Home composition instead of the native page').uncheck();
    await page.getByRole('button',{name:'Compare',exact:true}).click();
    await page.locator('[aria-label="Baseline native Home page"] main').waitFor();
    await page.locator('[aria-label="Draft native Home page"] main').waitFor();
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go('/admin/hero'); await sections.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await sections.click(); await go(); await sections.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go('/admin/pages?mode=studio'); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    assert.deepEqual(blocked,[]);
    console.log('PASS remembered Studio and Sections, explicit deep links, Hero independent, native Home and Compare, live link and private saved-draft tab, no mutations.');
  } finally { await browser?.close(); server.httpServer?.closeAllConnections(); await server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
