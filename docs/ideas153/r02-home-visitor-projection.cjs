const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const {executeSetNativeHomePresentation}=require('../../src/shared/graphCommands.ts');
const {HOME_RELEASE_COLLECTION,HOME_RELEASE_DOCUMENT,HOME_RELEASE_TEMPLATE}=require('../../src/shared/homeReleasePresentation.ts');
const active=createDefaultPresentationConfig(),saved=structuredClone(active);
const port=53996, origin='http://127.0.0.1:'+port;
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/axQAAAAASUVORK5CYII=';
const records=Array.from({length:6},(_,i)=>({id:String(8100001+i),name:'Fixture item '+(i+1),isAvailable:i%2===0,
  images:[image],description:'Synthetic.',detectedAt:1796000000000-i,url:'https://fixture.invalid/record/'+i}));
const rename=(bundle,title,limit,schedule)=>{
 bundle.hero.autoRotate=false;bundle.pages.home.sectionTitle=title;bundle.pages.home.listingsLimit=limit;
 const graph=migratePresentationToGraph(bundle);
 const edit=executeSetNativeHomePresentation(graph,{group:'monitoring',field:'scheduledLabel',value:schedule});
 assert.ok(edit.ok);
 bundle.graph=edit.graph;
};
rename(active,'Published fixture releases',3,'Published schedule');
rename(saved,'Saved fixture releases',4,'Saved schedule');
active.graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_TEMPLATE].props.homeReleaseMediaFit='contain';
const rawSaved=saved.graph.documents[HOME_RELEASE_DOCUMENT].nodes;
rawSaved[HOME_RELEASE_COLLECTION].binding.requiredAudience='member';
rawSaved[HOME_RELEASE_TEMPLATE].props.homeReleaseMediaFit='contain';
rawSaved[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement='hidden';
const projected=bundle=>({...publicSiteView(projectPublicSite(bundle)),source:'published',publicOrigin:origin});
assert.equal(projected(saved).graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION],undefined);

(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
  server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try {
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const faults=[],writes=[];
  const editor=await context(true);
  const visitor=await context(false);
  await visitor.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await check(visitor,'Published fixture releases','Published schedule',3,'contain');
  assert.equal(await visitor.getByText('Saved schedule',{exact:true}).count(),0);
  await editor.goto(origin+'/admin/pages?mode=studio&studioRoute=route-home',{waitUntil:'domcontentloaded'});
  const native=editor.frameLocator('iframe[title^="Public page preview at"]');
  await check(native,'Saved fixture releases','Saved schedule',4,'cover');
  await editor.locator('summary').filter({hasText:/^Home monitoring$/}).click();
  const field=editor.getByLabel('Scheduled check label',{exact:true});
  await field.fill('Working schedule');await field.press('Tab');
  await check(native,'Saved fixture releases','Working schedule',4,'cover');
  await editor.getByRole('button',{name:'Compare',exact:true}).click();
  const reference=editor.getByLabel('Baseline native Home page',{exact:true}).locator('iframe').contentFrame();
  const working=editor.getByLabel('Draft native Home page',{exact:true}).locator('iframe').contentFrame();
  await editor.getByLabel('Compare draft with').selectOption('active');
  await check(reference,'Published fixture releases','Published schedule',3,'contain');
  await check(working,'Saved fixture releases','Working schedule',4,'cover');
  await editor.getByLabel('Compare draft with').selectOption('saved');
  await check(reference,'Saved fixture releases','Saved schedule',4,'cover');
  await check(working,'Saved fixture releases','Working schedule',4,'cover');
  await editor.goto(origin+'/admin/pages?savedPreview=route-home',{waitUntil:'domcontentloaded'});
  await check(editor.frameLocator('iframe[title^="Public page preview at"]'),'Saved fixture releases','Saved schedule',4,'cover');
  assert.deepEqual(writes,[]);assert.deepEqual(faults,[]);
  console.log('PASS Home public/Working/Published/Saved/standalone revisions and restricted-template publishing parity.');

  async function context(owner){
   const p=await browser.newPage({viewport:{width:1600,height:980},serviceWorkers:'block',reducedMotion:'reduce'});
   p.setDefaultTimeout(18000);p.on('pageerror',e=>faults.push(e.message));
   await p.context().route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),path=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+path);return r.abort();}
    if(!path.startsWith('/api/'))return r.continue();
    if(path==='/api/session')return r.fulfill({json:owner?{authenticated:true,user:{id:'990000000000000001',username:'Fixture editor',isAdmin:true}}
      :{authenticated:false,user:null}});
    if(path==='/api/public/presentation')return r.fulfill({json:projected(active)});
    if(path==='/api/admin/pages-editor'&&owner)return r.fulfill({json:{
      bundle:saved,activeBundle:active,publication:{revision:5,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:['Home']}}});
    if(path==='/api/public/home-listings'||path==='/api/public/listings')return r.fulfill({json:{listings:records}});
    if(path==='/api/public/heartbeat')return r.fulfill({json:{lastCheckedAt:1796000000000,scheduledIntervalMs:600000}});
    if(path.startsWith('/api/admin/')||path==='/api/listing-prices'||path==='/api/history')faults.push('Unexpected protected read: '+path);
    return r.fulfill({json:{}});
   });
   await p.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
   return p;
  }
  async function check(scope,heading,schedule,visible,fit){
   await scope.getByRole('heading',{name:heading,exact:true}).waitFor();
   await scope.getByText(schedule,{exact:true}).waitFor();
   const media=scope.locator('[data-preview-region="vehicle-images"]');
   await media.nth(visible-1).waitFor();
   assert.equal(await media.count(),visible);
   assert.equal(await media.locator('img').first().evaluate(i=>i.ownerDocument.defaultView.getComputedStyle(i).objectFit),fit);
   assert.equal(await scope.locator('[data-preview-region="vehicle-stock"]').count(),visible);
  }
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
