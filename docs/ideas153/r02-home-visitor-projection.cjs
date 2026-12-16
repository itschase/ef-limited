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
  // Keep the earlier restricted-template witness above intact. Switch this
  // isolated draft to a valid public feed before exercising actual authoring.
  rawSaved[HOME_RELEASE_COLLECTION].binding.requiredAudience='anonymous';
  delete rawSaved[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement;
  await editor.goto(origin+'/admin/pages?mode=studio&studioRoute=route-home',{waitUntil:'domcontentloaded'});
  const badgeRow=editor.locator('[data-tree-node-id="home-listings-card-badge"]');
  const target=editor.getByLabel('Move target slot',{exact:true});
  const move=editor.getByRole('button',{name:'Move',exact:true});
  const titleRegion=scope=>scope.locator('main .snap-mandatory > div').first();
  const position=scope=>titleRegion(scope).evaluate(card=>{
    const stock=card.querySelectorAll('[data-preview-region="vehicle-stock"]');
    if(stock.length!==1)return ['not-one',stock.length];
    const item=stock[0], image=card.querySelector('[data-preview-region="vehicle-images"]');
    const title=card.querySelector('[data-preview-region="vehicle-title"]');
    return [image?.contains(item)?'media':title.compareDocumentPosition(item)&4?'after-title':'before-title',
      item.textContent.trim(),title.firstElementChild.textContent.trim()];
  });
  const expectPosition=async(scope,where,baseline)=>{
    const deadline=Date.now()+7000;
    let value;
    do {
      value=await position(scope);
      if(value[0]===where)break;
      await new Promise(resolve=>setTimeout(resolve,80));
    }while(Date.now()<deadline);
    assert.deepEqual(value,[where,...baseline.slice(1)]);
  };
  await badgeRow.press('Enter');
  await titleRegion(native).locator('[data-preview-region="vehicle-stock"]').waitFor();
  const originalBadge=await position(native);
  assert.equal(originalBadge[0],'media');
  await target.click();
  await editor.getByRole('option',{name:'After title',exact:true}).click();
  await move.press('Enter');
  await expectPosition(native,'after-title',originalBadge);
  assert.match(await badgeRow.getAttribute('aria-label'),/availability-after-title/);
  assert.equal(await badgeRow.getAttribute('aria-selected'),'true');
  await editor.getByTitle('Undo: Move Availability Status Badge',{exact:true}).click();
  await expectPosition(native,'media',originalBadge);
  await target.click();
  await editor.getByRole('option',{name:'After title',exact:true}).click();
  await move.click();
  await expectPosition(native,'after-title',originalBadge);
  await editor.getByTitle('Undo: Move Availability Status Badge',{exact:true}).click();
  await expectPosition(native,'media',originalBadge);
  const transfer=await editor.evaluateHandle(()=>new DataTransfer());
  await badgeRow.dispatchEvent('dragstart',{dataTransfer:transfer});
  const drop=editor.locator('[data-home-badge-drop-slot="availability-after-title"]');
  await drop.waitFor();
  await drop.dispatchEvent('dragover',{dataTransfer:transfer});
  await drop.dispatchEvent('drop',{dataTransfer:transfer});
  await transfer.dispose();
  await expectPosition(native,'after-title',originalBadge);
  await editor.getByRole('button',{name:'Compare',exact:true}).click();
  await editor.getByLabel('Compare draft with').selectOption('active');
  await expectPosition(reference,'media',originalBadge);
  await expectPosition(working,'after-title',originalBadge);
  await expectPosition(visitor,'media',originalBadge);
  // Verify the authored "On image" slot still inherits native fallback: if
  // the media field is deliberately blank, status is shown after the title.
  const movedBack=executeSetNativeHomePresentation(saved.graph,{group:'cards',field:'homeReleaseBadgePlacement',value:'media'});
  assert.ok(movedBack.ok);
  saved.graph=movedBack.graph;
  const storedNodes=saved.graph.documents[HOME_RELEASE_DOCUMENT].nodes;
  assert.equal(storedNodes['home-listings-card-badge'].slotName,'availability-media');
  storedNodes['home-listings-card-media'].disposition='explicit_blank';
  for(const width of [375,1280]){
   await editor.setViewportSize({width,height:900});
   await editor.goto(origin+'/admin/pages?savedPreview=route-home',{waitUntil:'domcontentloaded'});
   await native.locator('main .snap-mandatory > div').first().waitFor();
   assert.equal(await titleRegion(native).locator('[data-preview-region="vehicle-images"]').count(),0);
   await expectPosition(native,'after-title',originalBadge);
  }
  const phone=await context(true,{width:375,height:812},true);
  try {
   await phone.goto(origin+'/admin/pages?mode=studio&studioRoute=route-home',{waitUntil:'domcontentloaded'});
   const phoneBadge=phone.locator('[data-tree-node-id="home-listings-card-badge"]');
   await phoneBadge.tap();
   const phoneTarget=phone.getByLabel('Move target slot',{exact:true});
   assert.match(await phoneTarget.getAttribute('aria-describedby'),/studio-home-badge-current/);
   await phoneTarget.tap();
   await phone.getByRole('option',{name:'Before title',exact:true}).tap();
   await phone.getByRole('button',{name:'Move',exact:true}).tap();
   await expectPosition(phone.frameLocator('iframe[title^="Public page preview at"]'),'before-title',originalBadge);
   assert.match(await phoneBadge.getAttribute('aria-label'),/availability-before-title/);
  }finally{await phone.context().close();}
  console.log('PASS one canonical badge moves by keyboard, touch and drag; undo, live, Compare and media-hidden Saved inherit their native behavior.');
  assert.deepEqual(writes,[]);assert.deepEqual(faults,[]);
  console.log('PASS Home public/Working/Published/Saved/standalone revisions and restricted-template publishing parity.');

  async function context(owner,viewport={width:1600,height:980},hasTouch=false){
   const p=await browser.newPage({viewport,hasTouch,serviceWorkers:'block',reducedMotion:'reduce'});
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
