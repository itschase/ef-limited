// Node 24, node --import tsx docs/ideas153/home-authority.cjs [--seal]
// Only synthetic inputs. The original seal must be made before editing product code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const { MONITOR_COPY } = require('../../src/shared/website.ts');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const { migratePresentationToGraph } = require('../../src/shared/graphMigration.ts');
const { projectPublicSite, publicSiteView } = require('../../src/publicSitePublication.ts');
const seal = process.argv.includes('--seal');
const legacyCase = process.env.EF_HOME_CASE === 'omitted-hero';
const path = process.env.EF_HOME_BASELINE || 'design-plans/r01-home-fixture.json';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const origin = 'http://127.0.0.1:53986';
const active = createDefaultPresentationConfig();
active.version = 1;
active.updatedAt = 1796000000000;
active.hero.autoRotate = false;
active.pages.home.listingsLimit = 3;
active.pages.home.showCommunity = true;
active.pages.home.communityCtaUrl = '';
if (legacyCase) active.pages.home.sectionOrder = ['telemetry','listings','community'];
const saved = structuredClone(active);
saved.pages.home.sectionTitle = 'Private fixture releases';
const heartbeat = {lastCheckedAt:1796000000000,lastSuccessAt:1796000000000,scheduledIntervalMs:600000,
  botStatus:'online',monitorHealth:{state:'verification_successful',label:'Verified'}};
const listings = Array.from({length:6}, (_,i) => ({id:String(8100001+i),name:'Fixture car '+(i+1),
  description:'A driver’s choice '+(i+1), images:['/icon.webp','/icon.webp?second'],url:'https://example.invalid/car/'+i,
  isAvailable:i%2===0,detectedAt:1796000000000-i,lastVerifiedAt:1796000000000,
  soldOutAt:i%2?1796000000000:null,lastHttpStatus:200,readiness:'ready'}));
const errors = [], forbidden = [];
let graph = seal ? undefined : migratePresentationToGraph(active);
if (process.env.EF_HOME_ADOPT === '1' && graph) {
  const {executeAdoptNativeHomeMonitoringDefaults} = require('../../src/shared/graphCommands.ts');
  const adopted = executeAdoptNativeHomeMonitoringDefaults(graph);
  assert.equal(adopted.ok,true,adopted.error);
  graph = adopted.graph;
}
const projection = () => publicSiteView(projectPublicSite({...active,graph}));
async function open(browser, width, role='guest', route='/', currentHeartbeat=heartbeat, currentArchive=()=>({})) {
  const page = await browser.newPage({viewport:{width,height:950},deviceScaleFactor:1,hasTouch:true,
    locale:'en-US',timezoneId:'UTC',reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
  page.on('pageerror',e=>errors.push(e.message));
  const reads=[], heartbeatResponses=[];
  page.on("response", response=>{
    if(new URL(response.url()).pathname==="/api/public/heartbeat") heartbeatResponses.push(response.status());
  });
  let viewer=role;
  await page.context().route('**/*',async r=>{
    const q=r.request(),u=new URL(q.url()),p=u.pathname;
    if(!['GET','HEAD'].includes(q.method())){forbidden.push(q.method()+' '+p);return r.abort();}
    if(u.origin!==origin)return r.abort();
    if(!p.startsWith('/api/'))return r.continue();
    reads.push(p);
    if (p==='/api/listing-prices' && viewer!=='member') return r.fulfill({status:401,json:{error:'fixture guest denied'}});
    const json=p==='/api/session'?viewer==='guest'?{authenticated:false,user:null}:
      {authenticated:true,user:{id:'123456789012345678',username:'Fixture',isAdmin:viewer==='owner'}}:
      p==='/api/admin/pages-editor'&&viewer==='owner'?{bundle:saved,activeBundle:active,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}:
      p==='/api/public/presentation'?{...projection(),source:'published',publicOrigin:origin}:
      p==='/api/public/heartbeat'?(typeof currentHeartbeat==='function'?await currentHeartbeat():currentHeartbeat):
      p==='/api/listing-prices'&&viewer==='member'?{prices:{8100001:{currency:'USD',amount:45.5}}}:
      p==='/api/public/home-listings'||p==='/api/public/listings'?{...(typeof currentHeartbeat==='function'?heartbeat:currentHeartbeat),listings,...currentArchive()}:{};
    if(p==='/api/public/heartbeat' && json.monitorHealth?.state==='data_stale') return r.fulfill({status:503,json});
    return r.fulfill({json});
  });
  await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:60000});
  return {page,reads,heartbeatResponses,setViewer(value){viewer=value;}};
}
async function snapshot(page) {
  await page.waitForFunction(() => document.querySelectorAll('[data-preview-region="vehicle-images"]').length === 3);
  return page.locator('main').first().evaluate(async m=>{
    const doc=m.ownerDocument,w=doc.defaultView;
    await doc.fonts.ready;
    const loaded=await doc.fonts.load('600 32px "Plus Jakarta Sans"');
    const c=doc.createElement('canvas').getContext('2d');
    c.font='600 32px "Plus Jakarta Sans"';
    await Promise.all([...m.querySelectorAll('img')].filter(i=>i.complete).map(i=>i.decode().catch(()=>{})));
    await Promise.race([new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r))),new Promise(r=>w.setTimeout(r,1000))]);
    const box=n=>{const b=n.getBoundingClientRect();return [b.x,b.y+w.scrollY,b.width,b.height].map(Math.round)};
    return {width:w.innerWidth,faces:loaded.filter(f=>f.status==='loaded').length,
      glyph:c.measureText('Label Home 2026: quick WAVE and www').width,
      words:m.innerText,invite:!!m.querySelector('#home-community-heading'),
      cards:m.querySelectorAll('[data-preview-region="vehicle-images"]').length,
      atoms:[...m.querySelectorAll('section,h1,h2,h3,a,button,img,[data-preview-region]')].map(n=>
        [n.tagName,n.dataset.previewRegion,n.getAttribute('href'),n.getAttribute('aria-label'),n.getAttribute('alt'),n.getAttribute('src'),box(n),w.getComputedStyle(n).fontSize])};
  });
}
async function run(browser) {
  const result={base:'45ef0012b19c1988773d00738f71c0327f9bff07',browser:browser.version(),
    fixture:hash({listings,heartbeat}),active:hash(active.pages),saved:hash(saved.pages),guest:[]};
  for(const width of [375,768,1280]){
    console.log('Opening Home at',width,'pixels');
    const {page,reads}=await open(browser,width);
    console.log('Capturing settled fixture at',width,'pixels');
    const info=await snapshot(page);
    assert.ok(info.faces>0);
    assert.equal(info.invite,false);
    assert.equal(info.cards,3);
    assert.equal(await page.locator('[data-preview-region="vehicle-price"]').count(),0);
    assert.ok(!reads.includes('/api/listing-prices'));
    assert.ok(!info.words.includes(saved.pages.home.sectionTitle));
    result.guest.push(info);
    console.log(width,info.cards,info.glyph,hash(info));
    await page.context().close();
  }
  assert.deepEqual(forbidden,[]);assert.deepEqual(errors,[]);
  if(seal)fs.writeFileSync(path,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  else {
    const comparison = process.env.EF_HOME_CANDIDATE;
    if (comparison) fs.writeFileSync(comparison, JSON.stringify(result,null,2)+'\n');
    const expected=JSON.parse(fs.readFileSync(path));
    const actual=JSON.parse(JSON.stringify(result));
    assert.deepEqual(actual,expected);
    const withDrift=change=>{
      const variant=structuredClone(actual);
      change(variant.guest[0]);
      assert.throws(()=>assert.deepEqual(variant,expected),{code:'ERR_ASSERTION'});
    };
    withDrift(view=>{view.cards--;view.atoms.splice(view.atoms.findIndex(atom=>atom[1]==='vehicle-images'),1);});
    withDrift(view=>{view.words+='’';});
    withDrift(view=>{view.invite=true;});
    console.log('PASS seal rejects a missing card, punctuation drift and a restored hidden section.');
    if (legacyCase) {
      console.log('PASS untouched Home parity when legacy section order omits the hero.');
      return;
    }
    const member=await open(browser,1280,'member');
    const price=member.page.locator('[data-preview-region="vehicle-price"]');
    await price.first().waitFor();
    assert.equal(await price.count(),1);
    assert.match(await price.innerText(), /45\.50/);
    assert.ok(member.reads.includes('/api/listing-prices'));
    assert.equal(await member.page.locator('[href^="/admin/images"]').count(),0);
    const previousReads=member.reads.filter(path=>path==='/api/listing-prices').length;
    member.setViewer('guest');
    await member.page.reload({waitUntil:'domcontentloaded'});
    await member.page.locator('[data-preview-region="vehicle-images"]').first().waitFor();
    assert.equal(await price.count(),0);
    assert.equal(member.reads.filter(path=>path==='/api/listing-prices').length,previousReads);
    await member.page.context().close();
    console.log('PASS isolated member price and same-context guest reload without price reads.');
    const {executeSetNativeHomePresentation,executeSetNativeHomeSections,executeSetNativeHomeMonitoringInstances} =
      require('../../src/shared/graphCommands.ts');
    const {defaultMonitoringInstances} = require('../../src/shared/nativeMonitoring.ts');
    const command = result => {
      assert.equal(result.ok,true,result.error);
      graph = result.graph;
    };
    command(executeSetNativeHomePresentation(graph,{group:'cards',field:'homeReleaseCount',value:6}));
    command(executeSetNativeHomePresentation(graph,{group:'cards',field:'homeReleaseBadgePlacement',value:'after-title'}));
    command(executeSetNativeHomeSections(graph,{sections:{order:['listings','hero']}}));
    const [schedule,status] = defaultMonitoringInstances();
    command(executeSetNativeHomeMonitoringInstances(graph,{instances:[{...schedule,placement:'afterListings'},status]}));
    const edited=await open(browser,1280);
    await edited.page.waitForFunction(()=>document.querySelectorAll('[data-preview-region="vehicle-images"]').length===6);
    const after=edited.page.locator('[data-home-monitoring="afterListings"]');
    assert.match(await after.innerText(), /Scheduled Store Check/);
    assert.doesNotMatch(await after.innerText(), /Store Monitoring/);
    const first=edited.page.locator('[data-preview-region="vehicle-images"]').first();
    assert.equal(await first.locator('[data-preview-region="vehicle-stock"]').count(),0);
    assert.equal(await edited.page.locator('[data-preview-region="vehicle-stock"]').count(),6);
    assert.ok(!edited.reads.includes('/api/listing-prices'));
    assert.deepEqual(forbidden,[]);
    assert.deepEqual(errors,[]);
    await edited.page.context().close();
    console.log('PASS intentional projected Home edits: six cards, badges outside images, independently relocated schedule.');
    // The native monitor card authoring layer must not change runtime cadence, resurrect
    // explicitly removed cards, or disturb the collection when crossing release slots.
    const unchanged = graph;
    command(executeSetNativeHomeMonitoringInstances(graph,{instances:[
      {...status,id:'ordered-status-a',placement:'beforeListings',label:'Fixture first status'},
      {...schedule,placement:'end'},
      {...status,id:'ordered-status-b',placement:'beforeListings',label:'Fixture second status'},
      {...status,id:'hidden-status',placement:'beforeListings',label:'Never render this fixture',hidden:true},
    ]}));
    for (const width of [375,1280]) {
      const run=await open(browser,width);
      await run.page.waitForFunction(()=>document.querySelectorAll('[data-preview-region="vehicle-images"]').length===6);
      const before=run.page.locator('[data-home-monitoring="beforeListings"]');
      const end=run.page.locator('[data-home-monitoring="end"]');
      const text=await before.innerText();
      assert.match(text,/Fixture first status[\s\S]*Fixture second status/);
      assert.doesNotMatch(await run.page.locator('main').first().innerText(),/Never render this fixture/);
      assert.match(await end.innerText(),/Scheduled Store Check/);
      assert.equal(await run.page.locator('[data-home-monitoring="afterListings"]').count(),0);
      assert.ok(run.reads.includes('/api/public/heartbeat'));
      assert.ok(!run.reads.includes('/api/listing-prices'));
      await run.page.context().close();
    }
    command(executeSetNativeHomeMonitoringInstances(graph,{instances:[
      {...status,id:'relocated-status-left',placement:'beforeListings'},
      {...status,id:'relocated-status-right',placement:'afterListings'},
    ]}));
    let unblockHeartbeat;
    const heldHeartbeat=new Promise(resolve=>{unblockHeartbeat=resolve;});
    const running = await open(browser,375,'guest','/',async()=>{
      await heldHeartbeat;
      return {...heartbeat,monitorHealth:{state:'verification_blocked',label:'Fixture blocked'}};
    });
    const movedStatuses=running.page.locator('[data-home-monitoring="beforeListings"], [data-home-monitoring="afterListings"]');
    try {
      await movedStatuses.getByText(MONITOR_COPY.loading,{exact:true}).first().waitFor();
      assert.equal(await movedStatuses.getByText(MONITOR_COPY.loading,{exact:true}).count(),2);
    } finally { unblockHeartbeat(); }
    await movedStatuses.getByText(MONITOR_COPY.blocked,{exact:true}).first().waitFor();
    assert.equal(await movedStatuses.getByText(MONITOR_COPY.blocked,{exact:true}).count(),2);
    assert.equal(await movedStatuses.getByText(MONITOR_COPY.healthy,{exact:true}).count(),0);
    assert.deepEqual(running.heartbeatResponses,[200]);
    await running.page.context().close();
    let stale=true;
    const archived=await open(browser,1280,'guest','/',()=>stale
      ? {scheduledIntervalMs:heartbeat.scheduledIntervalMs,monitorHealth:{state:'data_stale'}} : heartbeat,
      ()=>stale?{archiveFallback:true,archiveSavedAt:1796000000000}:{});
    const relocated=archived.page.locator('[data-home-monitoring="beforeListings"], [data-home-monitoring="afterListings"]');
    await archived.page.getByText('Showing the saved archive',{exact:true}).waitFor();
    await relocated.getByText(MONITOR_COPY.stale,{exact:true}).first().waitFor();
    assert.equal(await relocated.getByText(MONITOR_COPY.stale,{exact:true}).count(),2);
    assert.equal(await relocated.locator('time').count(),0);
    assert.equal(await relocated.getByText(MONITOR_COPY.healthy,{exact:true}).count(),0);
    assert.equal(await archived.page.locator('[data-preview-region="vehicle-images"]').count(),6);
    assert.deepEqual(archived.heartbeatResponses,[503]);
    stale=false;
    await archived.page.reload({waitUntil:'domcontentloaded'});
    await relocated.getByText(MONITOR_COPY.healthy,{exact:true}).first().waitFor();
    assert.equal(await relocated.getByText(MONITOR_COPY.healthy,{exact:true}).count(),2);
    assert.equal(await archived.page.getByText('Showing the saved archive',{exact:true}).count(),0);
    assert.deepEqual(archived.heartbeatResponses,[503,200]);
    await archived.page.context().close();
    console.log('PASS separated monitoring cards share one completed heartbeat per page load across held/blocked, HTTP 503 archive, and recovery after reload.');
    command(executeSetNativeHomeMonitoringInstances(graph,{instances:[]}));
    const omitted=await open(browser,375);
    await omitted.page.waitForFunction(()=>document.querySelectorAll('[data-preview-region="vehicle-images"]').length===6);
    assert.equal(await omitted.page.locator('[data-home-monitoring]').count(),0);
    assert.doesNotMatch(await omitted.page.locator('main').first().innerText(),/Scheduled Store Check|Store Monitoring/);
    await omitted.page.context().close();
    graph=unchanged;
    assert.deepEqual(forbidden,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS native monitoring ordering, hidden card, final placement and explicit empty at isolated visitor routes.');

  }
}
(async()=>{
  const server=await (await import('vite')).createServer({configLoader:'runner',envFile:false,logLevel:'error',
    server:{host:'127.0.0.1',port:53986,strictPort:true,hmr:false}});
  let browser;
  try{
    await server.listen();
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    await run(browser);
  }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error((e.stack||String(e)).slice(0,2200),errors);process.exitCode=1});
