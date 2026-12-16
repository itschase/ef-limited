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
  let account=accountA;
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.abort();
   if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+url.pathname);return route.abort();}
   if(url.pathname==='/api/session')return route.fulfill({json:{authenticated:true,user:{id:account,isAdmin:true,username:'Local editor'}}});
   if(url.pathname==='/api/admin/pages-editor')return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
   if(url.pathname==='/api/public/presentation')return route.fulfill({json:{...bundle,source:'published',publicOrigin:origin}});
   if(url.pathname.startsWith('/api/public/history/'))detailReads.push(url.pathname);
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
  const before=await readPrefs(accountA);
  assert.deepEqual(before.routes['route-home'],{breakpoint:'desktop',desktopWidth:1280,scale:'actual',selection:['home-listings-section'],documentId:'doc-home'});
  await chooseRoute(/^\/features/);
  await viewBtn('Mobile 375px').press('Enter');
  const features=page.frameLocator('iframe[title="Native Features page preview"]');
  await features.locator('main').waitFor();
  await page.waitForFunction(()=>document.querySelector('iframe[title="Native Features page preview"]')?.contentWindow?.innerWidth===375);
  await page.reload();
  await features.locator('main').waitFor();
  assert.equal(await features.locator('html').evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
  await chooseRoute(/^\/ —|^\/\s/);
  await selected('home-listings-section').waitFor();
  assert.equal(await page.getByLabel('Preview scale',{exact:true}).inputValue(),'actual');
  await page.reload();
  await selected('home-listings-section').waitFor();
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
  assert.deepEqual(detailReads,[]);
  assert.deepEqual(writes,[]); assert.deepEqual(faults,[]);
  console.log('PASS per-route camera and selection, same true CSS viewport in Fit/Actual, separate account settings, stale fallback, saved isolation and no graph or API writes.');
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
