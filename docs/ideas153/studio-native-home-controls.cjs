const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const bundle = createDefaultPresentationConfig();
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const port = Number(process.env.EF_WITNESS_PORT || 53854);
const origin = 'http://127.0.0.1:' + port;
const listing = {id:'1234567',name:'Fixture vehicle',description:'Exact fixture description',url:'https://example.invalid/fixture',
  images:['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/axQAAAAASUVORK5CYII='],detectedAt:1796000000000,isAvailable:true};
bundle.hero.autoRotate=false;
(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ configLoader:'runner', envFile:false, logLevel:'error', cacheDir:'node_modules/.vite-workspace-'+port,
    server:{ host:'127.0.0.1',port,strictPort:true,hmr:false } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
    const phone=process.env.EF_HOME_STUDIO_PHONE === '1';
    const page = await browser.newPage({ viewport:phone?{width:375,height:812}:{width:1850,height:1000},hasTouch:phone,serviceWorkers:'block' });
    page.setDefaultTimeout(25000);
    const blocked=[], errors=[]; let visitorProjection;
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().route('**/*',async route => {
      const request=route.request(), url = new URL(request.url());
      if (url.origin!==origin) return route.abort();
      if (!['GET','HEAD'].includes(request.method())) { blocked.push(url.pathname); return route.abort(); }
      if (url.pathname==='/api/session' && visitorProjection) return route.fulfill({json:{authenticated:false,user:null}});
      if (url.pathname==='/api/session') return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Fixture'}}});
      if (url.pathname==='/api/admin/pages-editor') return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
      if (url.pathname==='/api/public/presentation') return route.fulfill({json:visitorProjection || bundle});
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
    await page.locator('summary').filter({hasText:/^Home section layout$/}).click();
    await page.getByRole('button',{name:'Hide Recent releases',exact:true}).click();
    await home.locator('[data-preview-region="vehicle-images"]').first().waitFor({state:'detached'});
    await page.getByRole('button',{name:'Undo: Edit Home section layout',exact:true}).click();
    await home.locator('[data-preview-region="vehicle-images"]').first().waitFor();
    const historyKey='ef-studio-recovery-v3:123456789012345678';
    const move=page.getByRole('button',{name:'Move Recent releases up',exact:true});
    await move.focus();
    await move.press('Enter');
    await page.waitForFunction(key=>Boolean(JSON.parse(localStorage.getItem(key))?.graph.documents['doc-home'].nativeHomeSections?.order),historyKey);
    const changed=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).graph.documents['doc-home'].nativeHomeSections.order,historyKey);
    assert.ok(changed.indexOf('listings') < changed.indexOf('community'));
    await page.getByRole('button',{name:'Undo: Edit Home section layout',exact:true}).click();
    await page.waitForFunction(key=>!JSON.parse(localStorage.getItem(key))?.graph.documents['doc-home'].nativeHomeSections,historyKey);
    const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('ef-studio-recovery-v3:123456789012345678')).graph);
    assert.equal(draft.documents['doc-home'].nodes['home-hero'].props.nativeHomeHero.fontSizePreset,'display');
    assert.equal(draft.documents['doc-home'].nodes['home-telemetry'].props.nativeHomeMonitoring.scheduledLabel,'Fixture next check');
    await page.locator('summary').filter({hasText:/^Monitoring cards$/}).click();
    const adoptedCopy=await home.locator('main').innerText();
    const adopt=page.getByRole('button',{name:'Edit existing cards in Outline',exact:true});
    assert.match(await adopt.getAttribute('aria-describedby'),/studio-monitoring-adopt-help/);
    if (phone) await adopt.tap(); else await adopt.press('Enter');
    await page.getByRole('button',{name:'Undo: Make default Home monitoring cards movable',exact:true}).waitFor();
    assert.equal(await home.locator('main').innerText(),adoptedCopy);
    assert.equal(await home.getByText('Fixture next check',{exact:true}).count(),1);
    assert.equal(await home.getByText('Store Monitoring',{exact:true}).count(),1);
    const scheduleRow=page.locator('[data-tree-node-id="home-monitoring-card--home-scheduled-store-check"]');
    await scheduleRow.click();
    const target=page.getByRole('combobox',{name:'Move target slot',exact:true});
    await target.click();
    await page.getByRole('option',{name:'After recent releases',exact:true}).click();
    const moveCard=page.getByRole('button',{name:'Move',exact:true});
    if (phone) await moveCard.tap(); else await moveCard.press('Enter');
    const after=home.locator('[data-home-monitoring="afterListings"]');
    await after.getByText('Fixture next check',{exact:true}).waitFor();
    assert.equal(await scheduleRow.evaluate(el=>el===el.ownerDocument.activeElement),true);
    assert.equal(await home.getByText('Fixture next check',{exact:true}).count(),1);
    const undoMove=page.getByRole('button',{name:/^Undo: Move/});
    await undoMove.click();
    await after.waitFor({state:'detached'});
    await home.getByText('Fixture next check',{exact:true}).waitFor();
    const transfer=await page.evaluateHandle(()=>new DataTransfer());
    await scheduleRow.dispatchEvent('dragstart',{dataTransfer:transfer});
    await page.locator('[data-home-monitoring-drop-slot="end"]').dispatchEvent('drop',{dataTransfer:transfer});
    const end=home.locator('[data-home-monitoring="end"]');
    await end.getByText('Fixture next check',{exact:true}).waitFor();
    await undoMove.click();
    await end.waitFor({state:'detached'});
    await home.getByText('Fixture next check',{exact:true}).waitFor();
    console.log('PASS monitoring node keyboard move, focus, drag event and Undo with native renderer.');
    if(!phone){
      const cardAppearance=page.locator('summary').filter({hasText:/^Home release card appearance$/});
      if(!await cardAppearance.evaluate(n=>n.parentElement.open))await cardAppearance.click();
      const density=page.getByLabel('Release card spacing',{exact:true});
      const mobile=page.getByLabel('Release card spacing on mobile',{exact:true});
      const describedBy=field=>field.evaluate(el=>el.ownerDocument.getElementById(el.getAttribute('aria-describedby'))?.textContent||'');
      assert.match(await describedBy(density),/20px.*Native default/);
      assert.match(await describedBy(mobile),/20px.*Inherited native default/);
      await density.selectOption('comfortable');
      await mobile.selectOption('compact');
      const card=scope=>scope.locator('main div:has(> div > [data-preview-region="vehicle-title"])').first();
      async function paddingOf(scope,expected){
        const n=card(scope);
        await n.waitFor();
        // Wait for both the CSS media query and the isolated portal resize.
        for(let i=0;i<50;i++){
          const padding=await n.evaluate(el=>getComputedStyle(el).padding);
          if(padding===expected)return;
          await new Promise(r=>setTimeout(r,50));
        }
        assert.equal(await n.evaluate(el=>getComputedStyle(el).padding),expected);
      }
      const captureProjection=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).graph,historyKey)
        .then(graph=>({...publicSiteView(projectPublicSite({...bundle,graph})),source:'published',publicOrigin:origin}));
      await page.getByTitle('Mobile 375px',{exact:true}).click();
      await paddingOf(home,'12px');
      await page.getByTitle('Tablet 768px',{exact:true}).click();
      await paddingOf(home,'24px');
      assert.match(await describedBy(density),/Comfortable \(24px\).*Authored base.*Compact \(12px\).*Authored mobile override/);
      assert.match(await describedBy(mobile),/Compact \(12px\).*Authored mobile override/);
      const compact=await captureProjection();
      await mobile.selectOption('');
      assert.equal(await density.inputValue(),'comfortable');
      await page.getByTitle('Mobile 375px',{exact:true}).click();
      await paddingOf(home,'24px');
      assert.match(await describedBy(mobile),/Comfortable \(24px\).*Inherited from authored base/);
      const inherited=await captureProjection();
      visitorProjection=compact;
      await page.setViewportSize({width:639,height:812});
      await go('/');
      await paddingOf(page,'12px');
      assert.equal(await page.evaluate(()=>innerWidth),639);
      await page.setViewportSize({width:640,height:812});
      await paddingOf(page,'24px');
      visitorProjection=inherited;
      await page.setViewportSize({width:639,height:812});
      await go('/');
      await paddingOf(page,'24px');
      assert.equal(await page.getByRole('heading',{level:1}).textContent(),headingCopy);
      console.log('PASS real Home card padding, independent mobile override at 639/640px, Studio reset and preserved native page copy.');
    }
    assert.deepEqual(blocked,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS native Home hero, monitoring control, card image fit and Undo, exact default copy, no mutations.');
  } finally { await browser?.close(); server.httpServer?.closeAllConnections(); await server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
