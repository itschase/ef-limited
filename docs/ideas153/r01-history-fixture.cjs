const assert=require('node:assert/strict');
const fs=require('node:fs');
const seal=process.argv.includes('--seal');
const baselinePath=process.env.EF_HISTORY_BASELINE;
if(seal&&!baselinePath)throw Error('Specify a fresh EF_HISTORY_BASELINE output before sealing.');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const bundle=createDefaultPresentationConfig();
const port=Number(process.env.EF_WITNESS_PORT||53988);
const origin='http://127.0.0.1:'+port;
const detail={id:'8100001',name:'Fixture archive vehicle',description:'Fixture only',images:[],
  url:'https://fixture.invalid/car',isAvailable:false,detectedAt:1796000000000,soldOutAt:1796003000000};
const price={currency:'USD',amount:45.5};
let graph;
const errors=[],writes=[],outbound=[];
async function session(browser,member,width,path,{stale=false,missingStock=false}={}){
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
    if(p==='/api/session')return route.fulfill({json:member?{authenticated:true,user:{id:'123456789012345678',isAdmin:false,username:'Fixture'}}
      :{authenticated:false,user:null,archiveFallback:stale}});
    if(p==='/api/public/presentation')return route.fulfill({json:{source:'published',publicOrigin:origin,
      ...publicSiteView(projectPublicSite({...bundle,graph}))}});
        if(p==='/api/public/home-listings')return route.fulfill({json:{listings:[record],archiveFallback:stale,archiveSavedAt:savedAt}});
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
const sig=(page,selector='main')=>page.locator(selector).first().evaluate(async root=>{
  const doc=root.ownerDocument;await doc.fonts.ready;
  const box=node=>{const r=node.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round);};
  return {text:root.innerText,atoms:[...root.querySelectorAll('h1,h2,h3,button,[data-preview-region],a[href]')].map(x=>
    [x.tagName,x.getAttribute('data-preview-region'),x.getAttribute('aria-label'),x.getAttribute('href'),box(x)])};
});
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 const filter='?q=fixture&status=sold_out&page=2';
 let browser;
 try {
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const sealed=baselinePath&&!seal?JSON.parse(fs.readFileSync(baselinePath)):null;
  const receipts={};
  for(const width of [375,1280]){
   const baseline={},migrated={};
   for(const [target,migrate] of (seal?[[baseline,false]]:[[baseline,false],[migrated,true]])){
    graph=migrate?migratePresentationToGraph(bundle):undefined;
    const visitor=await session(browser,false,width,'/history'+filter);
    await visitor.page.getByRole('heading',{name:'Sign In to Continue',exact:true}).waitFor();
    target.gate=await sig(visitor.page,'body');
    await visitor.page.goto(origin+'/history/'+detail.id+filter,{waitUntil:'domcontentloaded'});
    await visitor.page.getByRole('heading',{name:detail.name,exact:true}).waitFor();
    await visitor.page.getByText('Preview Unavailable',{exact:true}).waitFor();
    target.detail=await sig(visitor.page);
    assert.equal(hasProtected(visitor.reads),false);
    await visitor.page.goto(origin+'/history/8100999'+filter,{waitUntil:'domcontentloaded'});
    await visitor.page.getByRole('heading',{name:'Historical Listing Not Found',exact:true}).waitFor();
    target.missing=await sig(visitor.page);
    assert.equal(hasProtected(visitor.reads),false);
    await visitor.ctx.close();
    const member=await session(browser,true,width,'/history'+filter);
    await member.page.locator('[data-preview-region="vehicle-price"]').first().waitFor();
    assert.match(await member.page.locator('[data-preview-region="vehicle-price"]').first().innerText(),/45\.50/);
    assert.ok(member.reads.some(p=>p.startsWith('/api/history?')&&p.includes('status=sold_out')&&p.includes('q=fixture')));
    target.browse=await sig(member.page);
    await member.ctx.close();
    const archive=await session(browser,false,width,'/history',{stale:true,missingStock:true});
    await archive.page.getByText('Showing the saved archive',{exact:true}).waitFor();
    await archive.page.getByRole('button',{name:'Fixture missing stock flag',exact:true}).waitFor();
    const readCount=()=>archive.reads.filter(x=>x==='/api/public/home-listings').length;
    const previous=readCount();
    await archive.page.getByRole('button',{name:'Retry live history',exact:true}).click();
    await new Promise(resolve=>setTimeout(resolve,200));
    assert.ok(readCount()>previous);
    target.guestArchive=await sig(archive.page);
    await archive.page.goto(origin+'/history/'+detail.id,{waitUntil:'domcontentloaded'});
    await archive.page.getByRole('heading',{name:'Fixture missing stock flag',exact:true}).waitFor();
    await archive.page.getByText('Preview Unavailable',{exact:true}).waitFor();
    target.archiveDetail=await sig(archive.page);
    assert.equal(hasProtected(archive.reads),false);
    await archive.ctx.close();
   }
   receipts[width]=baseline;
   if(seal)continue;
   assert.deepEqual(migrated,baseline);
   if(sealed)assert.deepEqual(JSON.parse(JSON.stringify(migrated)),sealed[width]);
   console.log('PASS unmodified History gate, browse, missing gallery and unknown record at',width);
   const card=graph.documents['doc-history'].nodes['history-listings-item-template'];
   card.props.historyCardBadgePlacement='after-title';
   card.props.historyNative_historyCardBadgePlacement=true;
   const edit=await session(browser,true,width,'/history'+filter);
   await edit.page.waitForFunction(()=>document.querySelector('[data-preview-region="vehicle-title"] + [data-preview-region="vehicle-stock"]'));
   assert.equal(await edit.page.locator('[data-preview-region="vehicle-images"] [data-preview-region="vehicle-stock"]').count(),0);
   assert.match(await edit.page.locator('[data-preview-region="vehicle-price"]').first().innerText(),/45\.50/);
   await edit.page.getByRole('button',{name:detail.name,exact:true}).first().click();
   await edit.page.getByRole('heading',{name:detail.name,exact:true}).waitFor();
   await edit.page.getByRole('button',{name:'Close expanded vehicle listing',exact:true}).click();
   await edit.page.waitForURL(url=>url.pathname==='/history');
   const url=new URL(edit.page.url());
   assert.deepEqual(['q','status','page'].map(key=>url.searchParams.get(key)),['fixture','sold_out','2']);
   await edit.ctx.close();
   console.log('PASS published History placement and Back restore at',width);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  if(seal){fs.writeFileSync(baselinePath,JSON.stringify(receipts,null,2)+'\n',{flag:'wx'});console.log('Sealed original History states at 375 and 1280.');}
  assert.ok(outbound.every(host=>['cdn.discordapp.com','media.discordapp.net','fixture.invalid'].includes(host)),
    'unrecognized outbound attempted: '+outbound.join(', '));
 } finally {await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
