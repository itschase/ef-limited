const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const bundle=createDefaultPresentationConfig();
const port=Number(process.env.EF_WITNESS_PORT||53992);
const origin='http://127.0.0.1:'+port;
const detail={id:'8100001',name:'Fixture archive vehicle',description:'Fixture only',images:[],
  url:'https://fixture.invalid/car',isAvailable:false,detectedAt:1796000000000,soldOutAt:1796003000000};
const price={currency:'USD',amount:45.5};
let graph;
const errors=[],writes=[],outbound=[];
async function session(browser,member,width,path,{stale=false,missingStock=false,holdHistory=false,studio=false}={}){
  const record={...detail};
  if(missingStock) {
    delete record.isAvailable;
    delete record.soldOutAt;
    record.name='Fixture missing stock flag';
  }
  const savedAt=1796001000000;
  const ctx=await browser.newContext({viewport:{width,height:950},timezoneId:'UTC',locale:'en-US',
    serviceWorkers:'block',reducedMotion:'reduce'});
  const reads=[];
  await ctx.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url()),p=url.pathname;
    if(!['GET','HEAD'].includes(request.method())){writes.push(request.method()+' '+p);return route.abort();}
    if(url.origin!==origin){outbound.push(url.hostname);return route.abort();}
    if(!p.startsWith('/api/'))return route.continue();
    reads.push(p+url.search);
    if(p==='/api/session')return route.fulfill({json:member?{authenticated:true,user:{id:'123456789012345678',isAdmin:studio,username:'Fixture'}}
      :{authenticated:false,user:null,archiveFallback:stale}});
    if(p==='/api/admin/pages-editor' && studio) return route.fulfill({json:{bundle:{...bundle,graph},activeBundle:{...bundle,graph},publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
    if(p==='/api/public/presentation')return route.fulfill({json:{source:'published',publicOrigin:origin,
      ...publicSiteView(projectPublicSite({...bundle,graph}))}});
        if(p==='/api/public/home-listings')return route.fulfill({json:{listings:[record],archiveFallback:stale,archiveSavedAt:savedAt}});
    if(p==='/api/history' && holdHistory) await new Promise(resolve=>setTimeout(resolve,850));
    if(p==='/api/history')return member?route.fulfill({json:{items:[record],counts:{all:1,inStock:0,soldOut:1},page:2,totalPages:2,total:1}})
      :route.fulfill({status:401,json:{error:'Fixture guest denied'}});
    if(p==='/api/listing-prices')return member?route.fulfill({json:{prices:{[detail.id]:price}}})
      :route.fulfill({status:401,json:{error:'Fixture guest denied'}});
    if(p==='/api/public/history/'+detail.id)return route.fulfill({json:{ok:true,listing:record,archiveFallback:stale,archiveSavedAt:savedAt,publicOrigin:origin}});
    if(p.startsWith('/api/public/history/'))return route.fulfill({status:404,json:{error:'Fixture record not found'}});
    return route.fulfill({json:{}});
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
  await page.goto(origin+path,{waitUntil:'domcontentloaded'});
  return {ctx,page,reads};
}
const hasProtected=reads=>reads.some(x=>x==='/api/listing-prices'||x.startsWith('/api/history?'));
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try {
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of (process.env.EF_HISTORY_GRID_STUDIO_ONLY ? [] : [375,1280])){
   for(const [mode,authorized,expected] of [['roomy',false,'24px'],['tight',true,'16px'],['roomy',true,'32px']]){
    graph=migratePresentationToGraph(bundle);
    const props=graph.documents['doc-history'].nodes['history-collection'].props;
    props.historyGridGap=mode;
    props.historyNative_historyGridGap=authorized;
    const member=await session(browser,true,width,'/history?q=fixture&status=sold_out&page=2',{holdHistory:true});
    try {
     const loading=member.page.locator('[data-history-results-grid=loading]');
     await loading.waitFor();
     const gap=el=>getComputedStyle(el).gap;
     assert.equal(await loading.evaluate(gap),expected);
     const marker=member.page.locator('[data-preview-region="vehicle-price"]').first();
     await marker.waitFor();
     assert.match(await marker.innerText(),/45\.50/);
     const results=member.page.locator('[data-history-results-grid=results]');
     assert.equal(await results.evaluate(gap),expected);
     assert.ok(member.reads.some(p=>p.startsWith('/api/history?')&&p.includes('status=sold_out')&&p.includes('q=fixture')&&p.includes('page=2')));
     assert.match(await member.page.locator('main').innerText(),/Page 2 of 2/);
    } finally {await member.ctx.close();}
    console.log('PASS History native loading/result gap',expected,'at',width);
   }
   const guest=await session(browser,false,width,'/history');
   try {
    await guest.page.getByRole('heading',{name:'Sign In to Continue',exact:true}).waitFor();
    assert.equal(hasProtected(guest.reads),false);
   } finally {await guest.ctx.close();}
   console.log('PASS guest gate without protected reads at',width);
  }
  if(process.env.EF_HISTORY_GRID_STUDIO_ONLY){
   graph=migratePresentationToGraph(bundle);
   const view=await session(browser,true,1850,'/admin/pages?mode=studio',{studio:true});
   try {
    const page=view.page;
    page.setDefaultTimeout(6500);
    await page.getByLabel('Route and document').click();
    await page.getByRole('option',{name:/^\/history(?!\/)/}).click();
    await page.locator('summary').filter({hasText:/^Preview scenarios$/}).click();
    await page.getByRole('button',{name:'Signed-in member',exact:true}).click();
    const frame=page.frameLocator('iframe[title="Native History page preview"]');
    const result=frame.locator('[data-history-results-grid=results]');
    await result.waitFor();
    const gap=el=>getComputedStyle(el).gap;
    assert.equal(await result.evaluate(gap),'24px');
    await page.getByText('Vehicle Archive Grid',{exact:true}).first().click();
    const control=page.getByLabel('Archive card spacing',{exact:true});
    await control.click();
    await page.getByRole('option',{name:'Compact (16 px)',exact:true}).click();
    assert.equal(await result.evaluate(gap),'16px');
    await control.click();
    await page.getByRole('option',{name:'Use original spacing (24 px)',exact:true}).click();
    assert.equal(await result.evaluate(gap),'24px');
    console.log('PASS Studio History inspector compact and inherited reset');
   } finally {await view.ctx.close();}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  assert.ok(outbound.every(host=>['cdn.discordapp.com','media.discordapp.net','fixture.invalid'].includes(host)),
    'unrecognized outbound attempted: '+outbound.join(', '));
 } finally {await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
