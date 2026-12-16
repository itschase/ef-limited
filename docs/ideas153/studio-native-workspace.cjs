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
    const blocked=[], errors=[], publicDetailReads=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.context().addCookies([{name:'ef-studio-fixture',value:'owner',url:origin}]);
    await page.context().route('**/*',async route => {
      const request=route.request(), url = new URL(request.url());
      if (url.origin!==origin) return route.abort();
      if (!['GET','HEAD'].includes(request.method())) { blocked.push(url.pathname); return route.abort(); }
      if (url.pathname==='/api/session') {
        const headers=await request.allHeaders();
        return route.fulfill({json:headers.cookie?.includes('ef-studio-fixture=owner')
          ? {authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Fixture'}}
          : {authenticated:false,user:null}});
      }
      if (url.pathname==='/api/admin/pages-editor') return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
      if (url.pathname==='/api/public/presentation') return route.fulfill({json:bundle});
      if (url.pathname.startsWith('/api/public/history/')) publicDetailReads.push(url.pathname);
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
    await home.getByText('Sign in with Discord',{exact:true}).waitFor();
    assert.equal(await home.getByText('Fixture',{exact:true}).count(),0,'a public visitor canvas does not show the editor identity');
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

    assert.equal(await page.getByRole('status').filter({hasText:'This model can look different from the live page.'}).count(),0);
    await page.getByLabel('Show experimental Home composition').check();
    await page.getByRole('status').filter({hasText:'This model can look different from the live page.'}).waitFor();
    await frame.getByText('Evaluation Clock',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Return to native preview',exact:true}).click();
    await page.getByRole('status').filter({hasText:'This model can look different from the live page.'}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'Compare',exact:true}).click();
    await page.locator('[aria-label="Baseline native Home page"]').locator('iframe').contentFrame().locator('main').waitFor();
    await page.locator('[aria-label="Draft native Home page"]').locator('iframe').contentFrame().locator('main').waitFor();
    await page.getByRole('button',{name:'Compare',exact:true}).click();
    await page.getByText('Preview scenarios',{exact:true}).click();
    await page.getByRole('button',{name:'Loading',exact:true}).click();
    await page.getByText('Simulated preview',{exact:true}).waitFor();
    assert.equal(await page.getByText('Experimental composition',{exact:true}).count(),0);
    await page.getByTitle('Mobile 375px',{exact:true}).click();
    await page.getByLabel('Route and document').click();
    await page.getByRole('option',{name:/^\/features/}).click();
    const featureFrame=page.frameLocator('iframe[title="Native Features page preview"]');
    await featureFrame.locator('main').waitFor();
    await page.getByText('Native preview',{exact:true}).waitFor();
    assert.equal(await page.getByText('Simulated preview',{exact:true}).count(),0);
    assert.equal(await featureFrame.locator('html').evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
    assert.equal(new URL(page.url()).searchParams.get('studioRoute'),'route-features');
    await page.reload({waitUntil:'domcontentloaded'});
    await featureFrame.locator('main').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('studioRoute'),'route-features','route survives a reload');
    await go(await page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href'));
    await featureFrame.locator('main').waitFor();
    const back=page.getByRole('link',{name:'Back to Studio',exact:true});
    assert.equal(new URL(await back.getAttribute('href'),origin).searchParams.get('studioRoute'),'route-features');
    await back.click();
    await featureFrame.locator('main').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('studioRoute'),'route-features','saved Preview returns to the same route');
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go('/admin/hero'); await sections.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await sections.click(); await go(); await sections.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go('/admin/pages?mode=studio'); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    await go(); await studio.locator('xpath=self::*[@aria-pressed="true"]').waitFor();
    const beforeMalformed=publicDetailReads.length;
    await go('/admin/pages?savedPreview=route-history-detail&vehicle=not-an-id');
    await page.frameLocator('iframe[title="Native vehicle detail preview"]').getByRole('heading',{name:'Invalid Package ID',exact:true}).waitFor();
    assert.equal(publicDetailReads.length,beforeMalformed,'malformed saved package never fetches fallback vehicle data');
    // Simulate a valid local crash backup with an authored edit and real undo entry.
    const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
    const {executeUpdateNode}=require('../../src/shared/graphCommands.ts');
    const originalGraph=migratePresentationToGraph(bundle);
    const backupEdit=executeUpdateNode(originalGraph,{
      documentId:'doc-home',nodeId:'home-listings-section',label:'Fixture recovered edit',
      patchProps:{sectionTitle:'Recovered fixture heading',homeReleaseTitleAuthored:true},
    });
    assert.ok(backupEdit.ok && backupEdit.historyEntry);
    await page.evaluate(payload=>localStorage.setItem('ef-studio-recovery-v3:123456789012345678',JSON.stringify(payload)),{
      routeId:'route-home',baseRevision:1,documentRevision:backupEdit.graph.documentRevision,savedAt:1796000000000,
      graph:backupEdit.graph,undo:[backupEdit.historyEntry],redo:[],
    });
    await go('/admin/pages?mode=studio&studioRoute=route-home');
    await home.locator('main').waitFor();
    await page.getByText('Preview scenarios',{exact:true}).click();
    await page.getByRole('button',{name:'Loading',exact:true}).click();
    await page.getByText('Simulated preview',{exact:true}).waitFor();
    await page.getByTitle('Mobile 375px',{exact:true}).click();
    await page.getByRole('button',{name:'Sandbox and draft recovery',exact:true}).click();
    await page.getByRole('button',{name:'Restore Backup',exact:true}).click();
    await page.getByText('Native preview',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Undo: Fixture recovered edit',exact:true}).waitFor();
    assert.equal(await frame.locator('html').evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
    await verifyShortcutBoundary(page,sections);
    await page.setViewportSize({width:375,height:812});
    await verifyShortcutBoundary(page,sections);
    assert.deepEqual(blocked,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS remembered Studio and Sections, explicit deep links, Hero independent, native Home guest identity and Compare, route-preserving reload/Back to Studio, live link and private saved-draft tab, simulation navigation and recovery reset retained Mobile and Undo, scoped keyboard shortcuts and Finder focus restoration on desktop and mobile, no mutations.');
  } finally { await browser?.close(); server.httpServer?.closeAllConnections(); await server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });

async function verifyShortcutBoundary(page, outside){
  const quick=page.getByRole('button',{name:'Quick Find',exact:true});
  const panel=page.getByRole('dialog',{name:'Studio Quick Finder'});
  const filter=page.getByPlaceholder('Filter outline nodes…');
  const undo=page.getByTitle('Undo: Fixture recovered edit',{exact:true});
  await outside.focus();
  await outside.press('Control+k');
  assert.equal(await panel.count(),0,'mode switch is outside editor shortcut scope');
  const global=page.getByRole('dialog',{name:'Find a page'});
  await global.waitFor();
  await global.getByRole('combobox').press('Escape');
  await global.waitFor({state:'hidden'});
  await filter.focus();
  await filter.press('Control+k');
  assert.equal(await panel.count(),0,'outline search owns its text shortcuts');
  assert.equal(await global.count(),0,'the application finder also leaves text focus alone');
  await filter.press('Control+z');
  assert.equal(await undo.isEnabled(),true,'text undo did not change graph history');
  await quick.focus();
  assert.equal(await quick.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{
    key:'k',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true,
  }))),true,'IME event is neither consumed nor canceled');
  assert.equal(await panel.count(),0);
  await quick.press('Control+k');
  await panel.waitFor();
  assert.equal(await global.count(),0,'one chord opens only the focused finder');
  assert.equal(await panel.getByRole('textbox').evaluate(el=>el===el.ownerDocument.activeElement),true);
  await panel.getByRole('textbox').press('Escape');
  await panel.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.textContent?.trim()==='Quick Find');
  await quick.press('Control+z');
  await page.getByTitle('Redo: Fixture recovered edit',{exact:true}).waitFor();
  await quick.press('Control+Shift+z');
  await undo.waitFor();
}
