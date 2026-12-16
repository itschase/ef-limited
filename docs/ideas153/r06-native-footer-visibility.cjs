// R06: real native chrome, isolated save/activate/rollback through production functions.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {createMemoryR2}=require('../../src/localR2.ts');
const {ensureSiteState,saveSiteDraft,publishSite,readPublishedSite,publicSiteView,publicationSummary}=require('../../src/publicSitePublication.ts');
const regionPort=Number(process.env.EF_WITNESS_PORT||53976),origin='http://127.0.0.1:'+regionPort;
const ownerId='123456789012345678',base=createDefaultPresentationConfig();
base.hero.autoRotate=false;
base.graph=migratePresentationToGraph(base);
const kv=new Map();
const env={MEDIA_BUCKET:createMemoryR2({
 async getWithMetadata(k){const row=kv.get(k);return {value:row?.value.slice(0)??null,metadata:row?.metadata??null};},
 async put(k,value,options){kv.set(k,{value:value.slice(0),metadata:options?.metadata});},
 async delete(k){kv.delete(k);}
})};
const studio='/admin/pages?mode=studio&studioRoute=route-home';
const homeFrame='iframe[title^="Public page preview at"]';
const originalRows=['Features','Drop History','About'];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
  server:{host:'127.0.0.1',port:regionPort,strictPort:true,hmr:false}});
 let browser;
 try{
  const initial=await ensureSiteState(env,async()=>base);
  const original=initial.state.active.id;
  let current=initial.state;
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const writes=[],errors=[];
  async function open(owner,width){
   const context=await browser.newContext({viewport:{width,height:920},serviceWorkers:'block',reducedMotion:'reduce'});
   await context.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url()),p=url.pathname;
    if(url.origin!==origin)return r.abort();
    if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+p);return r.abort();}
    if(p==='/api/session')return r.fulfill({json:owner?{authenticated:true,user:{id:ownerId,username:'Fixture Owner',isAdmin:true}}:{authenticated:false,user:null}});
    if(p==='/api/admin/pages-editor'&&owner)return r.fulfill({json:{bundle:current.draft,
     activeBundle:await readPublishedSite(env),publication:publicationSummary(current)}});
    if(p==='/api/public/presentation')return r.fulfill({json:{source:'published',publicOrigin:origin,...publicSiteView(await readPublishedSite(env))}});
    if(p==='/api/public/heartbeat')return r.fulfill({json:{lastCheckedAt:1796000000000,scheduledIntervalMs:900000}});
    if(p.startsWith('/api/'))return r.fulfill({json:{listings:[]}});
    return r.continue();
   });
   const page=await context.newPage();page.setDefaultTimeout(14000);
   page.on('pageerror',error=>errors.push(error.message));
   await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
   return page;
  }
  const go=(p,path)=>p.goto(origin+path,{waitUntil:'domcontentloaded'});
  async function chrome(scope,hidden){
   const panel=scope.locator('.public-shell').first();
   const visible=panel.locator('footer a[href="/features"]');
   await panel.locator('footer a[href="/about"]').waitFor();
   await panel.locator('footer a[href="/privacy-policy"]').waitFor();
   await panel.locator('footer a[href="/terms-of-service"]').waitFor();
   if(hidden)await visible.waitFor({state:'detached'});else await visible.waitFor();
   assert.equal(await panel.locator('header a[href="/features"]:visible').count(),1);
   const siblings=await panel.locator('footer a').allTextContents();
   const selected=siblings.map(s=>s.trim()).filter(s=>originalRows.includes(s));
   assert.deepEqual(selected,hidden?originalRows.slice(1):originalRows);
   // The hero can briefly mount extra slide text across a React render.
   // Pin the stable main landmarks and destinations independently of animation.
   return panel.locator('#public-content').evaluate(main=>JSON.stringify({
     title:main.querySelector('h1')?.innerText,
     ctas:[...main.querySelectorAll('a[href]')].slice(0,2).map(a=>[a.textContent,a.getAttribute('href')])
   }));
  }
  const editor=await open(true,1600),visitor=await open(false,1280);
  await go(visitor,'/');const oldCopy=await chrome(visitor,false);
  await go(editor,studio);
  const frame=editor.frameLocator(homeFrame);
  const canvasCopy=await chrome(frame,false);
  await editor.locator('summary').filter({hasText:/^Shared navigation and footer$/}).press('Enter');
  await editor.locator('summary').filter({hasText:/^Footer$/}).press('Enter');
  const toggle=editor.getByRole('checkbox',{name:'Hide footer link Features',exact:true});
  assert.equal(await editor.getByRole('checkbox',{name:/^Hide footer link (Privacy Policy|Terms of Service)$/}).count(),0);
  await toggle.press('Space');
  assert.equal(await chrome(frame,true),canvasCopy);
  assert.equal(await chrome(visitor,false),oldCopy);
  await editor.getByRole('button',{name:/^Undo:.*footer/i}).click();
  await chrome(frame,false);
  await toggle.check();
  await chrome(frame,true);
  await editor.getByRole('button',{name:'Compare',exact:true}).click();
  await editor.getByLabel('Compare draft with').selectOption('active');
  await chrome(editor.getByLabel('Baseline native Home page',{exact:true}).locator('iframe').contentFrame(),false);
  await chrome(editor.getByLabel('Draft native Home page',{exact:true}).locator('iframe').contentFrame(),true);
  const graph=await editor.evaluate(key=>JSON.parse(localStorage.getItem(key)).graph,'ef-studio-recovery-v3:'+ownerId);
  current=await saveSiteDraft(env,current.revision,{graph});
  const affected=publicationSummary(current).graphImpact.routes.filter(row=>row.projectedChanges);
  assert.deepEqual(affected.map(row=>row.path).sort(),['/','/about','/features']);
  assert.ok(affected.every(row=>row.projectedChanges===1));
  await go(editor,studio);
  await editor.getByRole('button',{name:'Review & publish',exact:true}).click();
  const review=editor.getByRole('dialog',{name:'Publish saved website draft?'});
  const impact=review.getByRole('region',{name:'Publish impact',exact:true});
  for(const path of ['/','/features','/about']){
    const row=impact.locator('li:has(p:text-is('+JSON.stringify(path)+'))');
    await row.waitFor();
    assert.match(await row.innerText(),/Live fields\s+1/);
    await row.getByText('Examples to review: Shared footer link visibility',{exact:true}).waitFor();
  }
  await impact.getByText('Examples to review: Other public footer consumers',{exact:true}).waitFor();
  await review.getByRole('button',{name:'Keep editing',exact:true}).click();
  await review.waitFor({state:'hidden'});
  await chrome(visitor,false);
  console.log('PASS actual publish review reports one verified footer change per tested route without publishing.');
  await go(editor,'/admin/pages?savedPreview=route-home');
  await chrome(editor.frameLocator(homeFrame),true);
  await go(visitor,'/');assert.equal(await chrome(visitor,false),oldCopy);
  current=await publishSite(env,current.revision);
  for(const width of [375,1280]){
   await visitor.setViewportSize({width,height:920});
   for(const route of ['/', '/features', '/about']){
    await go(visitor,route);await chrome(visitor,true);
   }
  }
  const independent=structuredClone(current.draft.graph);
  independent.documents['doc-home'].title='Still private after rollback';
  current=await saveSiteDraft(env,current.revision,{graph:independent});
  current=await publishSite(env,current.revision,original);
  assert.equal(current.draft.graph.documents['doc-home'].title,'Still private after rollback');
  await go(visitor,'/');assert.equal(await chrome(visitor,false),oldCopy);
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  console.log('PASS footer-only change, unchanged desktop/mobile header, Undo, Working/Active/Saved, isolated activation across three pages, and rollback with newer private draft intact.');
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
