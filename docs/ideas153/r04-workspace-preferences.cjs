const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const bundle=createDefaultPresentationConfig();
bundle.graph=migratePresentationToGraph(bundle);
const port=Number(process.env.EF_WITNESS_PORT||53992),origin='http://127.0.0.1:'+port;
const accountA='123456789012345678',accountB='123456789012345679';
const key=id=>'ef-studio-view-v1:'+id;
const frame='iframe[title^="Public page preview at"]';
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
  const writes=[],faults=[],detailReads=[];
  const vehicle={id:'8100001',name:'Workspace fixture vehicle',description:'Offline fixture',images:[],isAvailable:false,detectedAt:1796000000000};
  let account=accountA;
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.abort();
   if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+url.pathname);return route.abort();}
   if(url.pathname==='/api/session')return route.fulfill({json:{authenticated:true,user:{id:account,isAdmin:true,username:'Local editor'}}});
   if(url.pathname==='/api/admin/pages-editor')return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
   if(url.pathname==='/api/public/presentation')return route.fulfill({json:{...bundle,source:'published',publicOrigin:origin}});
   if(url.pathname.startsWith('/api/public/history/')){
     detailReads.push(url.pathname);
     if(url.pathname.endsWith('/'+vehicle.id))return route.fulfill({json:{ok:true,listing:vehicle,publicOrigin:origin}});
     return route.fulfill({status:404,json:{error:'Fixture vehicle absent'}});
   }
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{listings:[]}});
   return route.continue();
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',error=>faults.push(error.message));
  const go=path=>page.goto(origin+path,{waitUntil:'domcontentloaded'});
  const studio='/admin/pages?mode=studio';
  const viewBtn=label=>page.getByTitle(label,{exact:true});
  const home=page.locator(frame).first();
  const outline=page.getByRole('tree',{name:'Document structure outline'});
  const row=id=>outline.locator('[data-tree-node-id="'+id+'"]');
  const selected=id=>row(id).locator('xpath=self::*[@aria-selected="true"]');
  const chooseRoute=async pattern=>{
    await page.getByLabel('Route and document').click();
    await page.getByRole('option',{name:pattern}).click();
  };
  const readPrefs=id=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(id));
  async function setView(){
   await page.getByLabel('Desktop width',{exact:true}).selectOption('1280');
   await page.getByLabel('Preview scale',{exact:true}).selectOption('fit');
   await page.waitForFunction((selector)=>{
     const f=document.querySelector(selector);
     return f?.contentWindow?.innerWidth===1280 && f.getBoundingClientRect().width<1279 &&
       document.documentElement.scrollWidth<=window.innerWidth;
   },frame);
   await page.getByLabel('Preview scale',{exact:true}).selectOption('actual');
   await page.waitForFunction((selector)=>{
     const f=document.querySelector(selector),stage=f?.closest('[data-preview-width]');
     return f?.contentWindow?.innerWidth===1280 && f.getBoundingClientRect().width===1280 &&
       stage?.scrollWidth>stage.clientWidth && document.documentElement.scrollWidth<=window.innerWidth;
   },frame);
  }
  await go(studio+'&studioRoute=route-home');
  await home.waitFor();
  await setView();
  await row('home-listings-section').focus();
  await row('home-listings-section').press('Enter');
  await selected('home-listings-section').waitFor();
  const heroSummary=page.locator('summary').filter({hasText:/^Home hero$/});
  const monitoringSummary=page.locator('summary').filter({hasText:/^Home monitoring$/});
  const isOpen=summary=>summary.evaluate(el=>el.parentElement.open);
  await heroSummary.press('Enter');
  await monitoringSummary.press('Enter');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.disclosures?.['home-monitoring']===true,key(accountA));
  await monitoringSummary.press('Enter');
  await page.waitForFunction(k=>{
    const d=JSON.parse(localStorage.getItem(k))?.disclosures;
    return d?.['home-hero']===true&&d?.['home-monitoring']===false;
  },key(accountA));
  const before=await readPrefs(accountA);
  assert.deepEqual(before.routes['route-home'],{breakpoint:'desktop',desktopWidth:1280,scale:'actual',selection:['home-listings-section'],documentId:'doc-home'});
  await chooseRoute(/^\/features/);
  await viewBtn('Mobile 375px').press('Enter');
  const features=page.frameLocator('iframe[title="Native Features page preview"]');
  await features.locator('main').waitFor();
  await page.waitForFunction(()=>document.querySelector('iframe[title="Native Features page preview"]')?.contentWindow?.innerWidth===375);
  // Route changes, unlike view or selection changes, are real same-document history entries.
  const sessionMarker='studio-same-document';
  await page.evaluate(marker=>{window.__studioHistoryWitness=marker;},sessionMarker);
  const navLength=()=>page.evaluate(()=>window.history.length);
  const onRoute=id=>page.waitForFunction(id=>new URL(location.href).searchParams.get('studioRoute')===id,id);
  const featuresLength=await navLength();
  await chooseRoute(/^\/about/);
  await onRoute('route-about');
  await viewBtn('Tablet 768px').press('Enter');
  assert.equal(await navLength(),featuresLength+1,'view changes do not add entries');
  const savedBeforeTraversal=await readPrefs(accountA);
  await page.goBack();
  await onRoute('route-features');
  await features.locator('main').waitFor();
  assert.equal(await features.locator('html').evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
  await page.goBack();
  await onRoute('route-home');
  await selected('home-listings-section').waitFor();
  assert.equal(await page.getByLabel('Preview scale',{exact:true}).inputValue(),'actual');
  await page.goForward();
  await onRoute('route-features');
  await features.locator('main').waitFor();
  await page.goForward();
  await onRoute('route-about');
  assert.equal(await page.evaluate(()=>window.__studioHistoryWitness),sessionMarker,'no full reload or cross-document history navigation');
  assert.equal(await navLength(),featuresLength+1,'back/forward never appends or erases the forward stack');
  assert.deepEqual(await readPrefs(accountA),savedBeforeTraversal,'traversal reads view preferences without mutating them');
  await page.goBack();
  await onRoute('route-features');
  await features.locator('main').waitFor();
  console.log('PASS native browser Back/Forward restores Home selection, Features viewport and About route with no cosmetic history entries.');

  await chooseRoute(/^\/history\/:\w+/);
  await onRoute('route-history-detail');
  const detailLength=await navLength();
  const study=page.frameLocator('iframe[title="Native vehicle detail preview"]');
  const packageInput=page.getByLabel('Preview another package ID');
  const packageButton=page.getByRole('button',{name:'Preview package',exact:true});
  const expectVehicle=async (id,heading)=>{
    await page.waitForFunction(id=>new URL(location.href).searchParams.get('vehicle')===id,id);
    await study.getByRole('heading',{name:heading,exact:true}).waitFor();
  };
  await packageInput.fill(vehicle.id);
  await packageButton.click();
  await expectVehicle(vehicle.id,vehicle.name);
  assert.equal(await navLength(),detailLength,'test selection updates the current detail link');
  const detailSaved=await page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
  assert.equal(new URL(detailSaved,origin).searchParams.get('vehicle'),vehicle.id);
  await chooseRoute(/^\/features/);
  await features.locator('main').waitFor();
  await page.goBack();
  await onRoute('route-history-detail');
  await expectVehicle(vehicle.id,vehicle.name);
  await packageInput.fill('8100999');
  await packageButton.click();
  await expectVehicle('8100999','Historical Listing Not Found');
  assert.equal(await study.getByRole('heading',{name:vehicle.name,exact:true}).count(),0);
  await page.goForward();
  await onRoute('route-features');
  await features.locator('main').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('vehicle'),null);
  await page.goBack();
  await onRoute('route-history-detail');
  await expectVehicle('8100999','Historical Listing Not Found');
  await page.goForward();
  await onRoute('route-features');
  await features.locator('main').waitFor();
  console.log('PASS real Studio history restores the explicit vehicle or its own missing state; no first-record substitution.');
  await page.reload();
  await features.locator('main').waitFor();
  assert.equal(await features.locator('html').evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
  await chooseRoute(/^\/ —|^\/\s/);
  await selected('home-listings-section').waitFor();
  assert.equal(await page.getByLabel('Preview scale',{exact:true}).inputValue(),'actual');
  await page.reload();
  await selected('home-listings-section').waitFor();
  assert.equal(await isOpen(heroSummary),true);
  assert.equal(await isOpen(monitoringSummary),false);
  const activePrefs=await readPrefs(accountA);
  await page.getByRole("button",{name:"Sandbox and draft recovery",exact:true}).click();
  await page.getByRole("button",{name:"Load into Sandbox",exact:true}).first().click();
  await page.getByText("Synthetic Sandbox Active:",{exact:true}).waitFor();
  await viewBtn("Tablet 768px").press("Enter");
  assert.deepEqual(await readPrefs(accountA),activePrefs);
  await page.getByRole("button",{name:"Exit Sandbox & Discard",exact:true}).click();
  await selected("home-listings-section").waitFor();
  assert.equal(await page.getByLabel("Desktop width",{exact:true}).inputValue(),"1280");
  assert.equal(await page.getByLabel("Preview scale",{exact:true}).inputValue(),"actual");
  const saved=await page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
  await go(saved);
  await page.getByText('Saved draft preview',{exact:true}).waitFor();
  await home.waitFor();
  assert.deepEqual(await readPrefs(accountA),activePrefs);
  await page.getByRole('link',{name:'Back to Studio',exact:true}).click();
  await selected('home-listings-section').waitFor();
  assert.equal(await page.getByRole('button',{name:'Saved',exact:true}).isDisabled(),true);
  // A stale child falls back to its existing native parent. A nonexistent
  // document is not allowed to restore the same ID against a different route.
  const stale=structuredClone(activePrefs);
  stale.routes['route-home'].selection=['deleted-fixture-id','home-listings-section'];
  stale.lastRoute='route-features';
  await page.evaluate(([k,prefs])=>localStorage.setItem(k,JSON.stringify(prefs)),[key(accountA),stale]);
  await go(studio);
  await features.locator('main').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('studioRoute'),'route-features');
  await go(studio+'&studioRoute=route-home');
  await selected('home-listings-section').waitFor();
  const later=await readPrefs(accountA);
  account=accountB;
  await go(studio);
  await home.waitFor();
  assert.equal(await selected('home-listings-section').count(),0);
  assert.equal(await readPrefs(accountB),null);
  assert.equal(await isOpen(heroSummary),false,'second account does not inherit the first account’s open section');
  await page.getByLabel('Desktop width',{exact:true}).selectOption('1280');
  assert.equal(await page.getByLabel('Preview scale',{exact:true}).inputValue(),'fit');
  await viewBtn('Tablet 768px').press('Enter');
  assert.equal((await readPrefs(accountB)).routes['route-home'].breakpoint,'tablet');
  assert.deepEqual(await readPrefs(accountA),later);
  await go('/admin/pages?savedPreview=route-missing');
  await page.getByText('No saved preview is available for this page.',{exact:true}).waitFor();
  assert.equal(await page.locator(frame).count(),0);
  await go(studio+'&studioRoute=route-does-not-exist&vehicle=not-an-id');
  await home.waitFor();
  assert.equal(new URL(page.url()).searchParams.get('studioRoute'),'route-home');
  assert.equal(new URL(page.url()).searchParams.get('vehicle'),null);
  // On short desktop, scroll the sidebars by keyboard without scrolling the
  // surrounding page, the other sidebar, or the actual native page frame.
  await page.setViewportSize({width:1840,height:560});
  const outlinePanel=page.getByRole('complementary',{name:'Page outline'});
  const inspector=page.getByRole('complementary',{name:'Editor inspector'});
  const outlineWidth=page.getByRole('slider',{name:'Outline rail width',exact:true});
  const inspectorWidth=page.getByRole('slider',{name:'Inspector rail width',exact:true});
  const railWidth=async panel=>Math.round(await panel.evaluate(n=>n.getBoundingClientRect().width));
  const outlineWidthBefore=await railWidth(outlinePanel);
  const inspectorWidthBefore=await railWidth(inspector);
  await outlineWidth.press('End');
  await page.waitForFunction(()=>document.querySelector('aside[aria-label="Page outline"]').getBoundingClientRect().width>=352);
  assert.ok(await railWidth(outlinePanel)>outlineWidthBefore);
  assert.equal(await railWidth(inspector),inspectorWidthBefore);
  await inspectorWidth.press('Home');
  await page.waitForFunction(()=>document.querySelector('aside[aria-label="Editor inspector"]').getBoundingClientRect().width<=241);
  assert.equal(await inspectorWidth.inputValue(),'240');
  await inspectorWidth.press('ArrowRight');
  assert.equal(await inspectorWidth.inputValue(),'241');
  const collapseOutline=page.getByRole('button',{name:'Collapse outline rail',exact:true});
  const expandOutline=page.getByRole('button',{name:'Expand outline rail',exact:true});
  await collapseOutline.press('Enter');
  await expandOutline.waitFor();
  assert.equal(await expandOutline.getAttribute('aria-expanded'),'false');
  assert.equal(await expandOutline.evaluate(el=>el===document.activeElement),true);
  await outline.waitFor({state:'hidden'});
  assert.equal(await railWidth(outlinePanel),128);
  await page.reload();
  await expandOutline.waitFor();
  assert.equal(await inspectorWidth.inputValue(),'241');
  await expandOutline.press('Space');
  await outline.waitFor();
  assert.equal(await outlineWidth.inputValue(),'352');
  const slider=await outlineWidth.boundingBox();
  assert.ok(slider);
  await page.mouse.click(slider.x+slider.width*.4,slider.y+slider.height/2);
  assert.ok(Number(await outlineWidth.inputValue())<352);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('PASS desktop native rail size controls, pointer, collapse focus, hidden outline, reopening and reload.');
  const panelBounds=locator=>locator.evaluate(el=>{
    const box=el.getBoundingClientRect();
    return {top:box.top,bottom:box.bottom,client:el.clientHeight,total:el.scrollHeight,tab:el.getAttribute('tabindex')};
  });
  await outlinePanel.scrollIntoViewIfNeeded();
  await inspector.focus();
  assert.equal((await panelBounds(inspector)).tab,'0');
  assert.equal((await panelBounds(outlinePanel)).tab,'0');
  await page.waitForFunction(()=>document.querySelector('aside[aria-label="Editor inspector"]').getBoundingClientRect().bottom<=innerHeight);
  const short=await panelBounds(inspector);
  assert.ok(short.total>short.client && short.bottom<=560 && short.top>=64,JSON.stringify(short));
  const offsets=()=>page.evaluate(selector=>({
    outer:document.scrollingElement.scrollTop,
    outline:document.querySelector('aside[aria-label="Page outline"]').scrollTop,
    inspect:document.querySelector('aside[aria-label="Editor inspector"]').scrollTop,
    frame:document.querySelector(selector).contentWindow.scrollY,
    width:document.querySelector(selector).contentWindow.innerWidth
  }),frame);
  async function settledOffsets(){
    // Chromium animates keyboard page scrolling even with reduced motion.
    let previous='', steady=0;
    for(let i=0;i<24;i++){
      const current=await offsets(), signature=JSON.stringify(current);
      steady=signature===previous?steady+1:0;
      if(steady===3)return current;
      previous=signature;
      await new Promise(resolve=>setTimeout(resolve,60));
    }
    throw new Error('Viewport scroll did not settle');
  }
  const inspectorStart=await settledOffsets();
  await page.keyboard.press('PageDown');
  await page.waitForFunction(label=>document.querySelector('aside[aria-label="'+label+'"]').scrollTop>0,'Editor inspector');
  const inspectorEnd=await settledOffsets();
  assert.ok(inspectorEnd.inspect>inspectorStart.inspect);
  assert.deepEqual({...inspectorEnd,inspect:inspectorStart.inspect},inspectorStart);
  await page.keyboard.press('Tab');
  assert.ok(await inspector.evaluate(el=>el.contains(document.activeElement) && el!==document.activeElement));
  await outlinePanel.focus();
  const outlineStart=await settledOffsets();
  await page.keyboard.press('PageDown');
  await page.waitForFunction(label=>document.querySelector('aside[aria-label="'+label+'"]').scrollTop>0,'Page outline');
  const outlineEnd=await settledOffsets();
  assert.ok(outlineEnd.outline>outlineStart.outline);
  assert.deepEqual({...outlineEnd,outline:outlineStart.outline},outlineStart);
  // The native Compare embeds already scroll themselves, so their labeled
  // cards must not introduce a second vertical scroller or tab stop.
  await chooseRoute(/^\/features/);
  const outlineDuringDialog=page.locator('aside[aria-label="Page outline"]');
  const opener=outlineDuringDialog.locator('[data-tree-node-id]').first();
  await opener.focus();
  await opener.press('Control+k');
  const finder=page.getByRole('dialog',{name:'Studio Quick Finder'});
  await finder.waitFor();
  await outlineDuringDialog.evaluate(el=>{el.scrollTop=el.scrollHeight});
  assert.equal(await opener.evaluate(el=>
    el.getBoundingClientRect().bottom<=el.closest('aside').getBoundingClientRect().top),true,'opener starts clipped');
  await finder.getByRole('textbox').press('Escape');
  await finder.waitFor({state:'hidden'});
  assert.equal(await opener.evaluate(el=>{
    const node=el.getBoundingClientRect(),panel=el.closest('aside').getBoundingClientRect();
    return el===document.activeElement&&node.top>=Math.max(64,panel.top)&&node.bottom<=Math.min(innerHeight,panel.bottom);
  }),true,'Escape restores visible focus, not only DOM focus');
  await viewBtn('Tablet 768px').press('Enter');
  await page.getByRole('button',{name:'Compare',exact:true}).click();
  const baseCompare=page.getByRole('region',{name:'Published',exact:true});
  const workCompare=page.getByRole('region',{name:'Working Draft',exact:true});
  const compareFrame=panel=>panel.frameLocator('iframe[title="Native Features page preview"]');
  for(const panel of [baseCompare,workCompare]){
    const content=compareFrame(panel).locator('main');
    await content.waitFor();
    assert.equal(await panel.evaluate(el=>getComputedStyle(el).overflowY),'visible');
    assert.equal(await panel.getAttribute('tabindex'),null);
    assert.equal(await content.evaluate(el=>el.ownerDocument.defaultView.innerWidth),768);
  }
  const outerCompare=await page.evaluate(()=>document.scrollingElement.scrollTop);
  await compareFrame(baseCompare).locator('main').evaluate(el=>el.ownerDocument.defaultView.scrollTo(0,250));
  await compareFrame(baseCompare).locator('main').evaluate(el=>{
    if(el.ownerDocument.defaultView.scrollY===0)throw new Error('Native Compare frame did not scroll');
  });
  assert.equal(await compareFrame(workCompare).locator('main').evaluate(el=>el.ownerDocument.defaultView.scrollY),0);
  assert.equal(await page.evaluate(()=>document.scrollingElement.scrollTop),outerCompare);
  await page.getByRole('button',{name:'Compare',exact:true}).click();
  await page.setViewportSize({width:375,height:812});
  await outlineWidth.waitFor({state:'hidden'});
  await inspectorWidth.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Collapse inspector rail',exact:true}).click();
  const expandInspector=page.getByRole('button',{name:'Expand inspector rail',exact:true});
  await expandInspector.waitFor();
  assert.equal(await expandInspector.getAttribute('aria-expanded'),'false');
  await expandInspector.click();
  await page.getByRole('button',{name:'Collapse inspector rail',exact:true}).waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('aside[tabindex="0"]')].every(el=>
    !['Page outline','Editor inspector'].includes(el.getAttribute('aria-label'))));
  for(const panel of [outlinePanel,inspector]) {
    assert.equal(await panel.evaluate(el=>getComputedStyle(el).overflowY),'visible');
    assert.equal(await panel.evaluate(el=>el.clientHeight+1>=el.scrollHeight),true);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  // Very short desktop recovers the same normal-flow layout.
  await page.setViewportSize({width:1840,height:400});
  assert.equal(await inspector.evaluate(el=>getComputedStyle(el).overflowY),'visible');
  console.log('PASS desktop keyboard side-panel scrolling is local; mobile and very short windows use document scrolling.');  assert.deepEqual([...new Set(detailReads)].sort(),['/api/public/history/8100001','/api/public/history/8100999']);
  assert.deepEqual(writes,[]); assert.deepEqual(faults,[]);
  console.log('PASS per-route camera and selection, same true CSS viewport in Fit/Actual, separate account settings, stale fallback, saved isolation and no graph or API writes.');
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
