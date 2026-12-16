// Rehearse native public/Studio read-state parity without contacting production.
const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_CORE||'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const configuration=createDefaultPresentationConfig();
const port=Number(process.env.EF_WITNESS_PORT||53957),origin='http://127.0.0.1:'+port;
const title='Controlled State Fixture Vehicle', wrongSource='Features catalog only: must never appear in Home';
const listing={id:'1234567',name:title,description:'Unchanged sample release.',url:'https://example.invalid/listing',images:[],isAvailable:true,detectedAt:1796000000000};
const body={listings:[listing],catalogVersion:23};
const gates=['/api/public/home-listings','/api/public/listings'];
const mutations=[],offOrigin=[],faults=[];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-native-read-state',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const route of ['home','features']){
   const direct=await open(browser,route,false),studio=await open(browser,route,true);
   const pair=[direct,studio];
   try{
    if(route==='home'){
      const signatures=[];
      for(const f of pair){
       const load=f.view.getByLabel('Loading vehicles',{exact:true});
       await load.waitFor();
       signatures.push(await load.evaluate(el=>[el.getAttribute('aria-busy'),el.childElementCount]));
       assert.equal(await f.view.getByText(configuration.pages.home.archiveEmptyTitle,{exact:true}).count(),0);
       assert.equal(await f.view.getByText(wrongSource,{exact:true}).count(),0,'held Home must not use the Features catalog');
      }
      assert.deepEqual(signatures,[["true",3],["true",3]]);
      for(const f of pair)f.release('error');
      for(const f of pair){
       await f.view.getByText(/Couldn['’]t load vehicles/).waitFor({timeout:6500}).catch(async e=>{console.error('home state',f.reads(),await f.view.locator('body').innerText(),faults);throw e;});
       assert.equal(await f.view.getByLabel('Loading vehicles',{exact:true}).count(),0);
       assert.equal(await f.view.getByText(configuration.pages.home.archiveEmptyTitle,{exact:true}).count(),0,'network failure is not a real empty archive');
       assert.equal(await f.view.getByText(wrongSource,{exact:true}).count(),0,'failed Home must not use the Features catalog');
       const previous=f.reads();
       f.set('archive');
       await f.view.locator('button').filter({hasText:/^Retry$/}).click();
       await f.view.getByText(title,{exact:true}).first().waitFor();
       assert.ok(f.reads()>previous,'Retry calls loopback public feed only');
       assert.equal(await f.view.getByText(/^Couldn't load vehicles\.$/).count(),0);
       await f.view.getByText('Showing the saved archive',{exact:true}).waitFor();
       await f.view.getByText(/^Live history is temporarily unavailable\. Newer releases may be missing\. Saved /).waitFor();
       const archiveRetry=f.view.getByRole('button',{name:'Retry live history',exact:true});
       const failedArchiveRetry=f.reads();
       f.set('error');
       await archiveRetry.press('Enter');
       await f.view.getByRole('button',{name:/^Checking[.…]$/}).waitFor();
       await archiveRetry.waitFor();
       assert.ok(f.reads()>failedArchiveRetry);
       await f.view.getByText(title,{exact:true}).first().waitFor();
       await f.view.getByText('Showing the saved archive',{exact:true}).waitFor();
       const archiveReads=f.reads();
       f.set('empty');
       await archiveRetry.press('Enter');
       await f.view.getByText(configuration.pages.home.archiveEmptyTitle,{exact:true}).waitFor();
       assert.ok(f.reads()>archiveReads,'archive Retry only makes a fresh public read');
       assert.equal(await f.view.getByText('Showing the saved archive',{exact:true}).count(),0);
      }
      console.log('Home native parity: held loading skeleton, no false archive empty, native failure copy, actual retry, and fallback listing recovery');
    }else{
      const signatures=[];
      for(const f of pair){
       await f.view.getByRole('tab',{name:'In Stock',exact:true}).waitFor();
       const skeleton=f.view.locator('main .animate-pulse').filter({hasNotText:/./});
       await skeleton.first().waitFor();
       signatures.push(await skeleton.count());
       assert.equal(await f.view.getByText(title,{exact:true}).count(),0);
      }
      assert.deepEqual(signatures,[3,3]);
      for(const f of pair)f.release('error');
      const empty=configuration.pages.features.sectionText?.['features-text-2']??'No Tracked Drops Stored Yet';
      for(const f of pair){
       await f.view.getByText(empty,{exact:true}).waitFor();
       assert.equal(await f.view.locator('main .animate-pulse').count(),0);
       await f.view.getByRole('tab',{name:'Sold Out',exact:true}).click();
       await f.view.getByText(configuration.pages.features.sectionText?.['features-text-4']??'No Archived Vehicles to Preview Yet',{exact:true}).waitFor();
       await f.view.getByRole('tab',{name:'Live Widget',exact:true}).click();
       await f.view.getByRole('tabpanel').waitFor();
       f.set('ready');await f.page.reload({waitUntil:'domcontentloaded'});
       await f.view.getByText(title,{exact:true}).first().waitFor();
       assert.equal(await f.view.getByText(empty,{exact:true}).count(),0);
       for(const tab of ['In Stock','Sold Out','Live Widget'])await f.view.getByRole('tab',{name:tab,exact:true}).waitFor();
      }
      console.log('Features native parity: native loading skeleton and fallback no-record copy on failure, clean recovery keeps all three tabs');
    }
   }finally{for(const f of pair){f.release('error');await f.ctx.close();}}
  }
  assert.deepEqual(mutations,[]);
  assert.deepEqual(offOrigin,[]);
  assert.deepEqual(faults,[]);
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

async function open(browser,route,studio){
 const width=375;
 const ctx=await browser.newContext({viewport:{width:studio?1440:width,height:950},serviceWorkers:'block'});
 let phase='loading',openGate,n=0,stop=0;
 const gate=new Promise(r=>openGate=r);
 const target=route==='home'?gates[0]:gates[1];
 await ctx.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),p=url.pathname;
  if(!['GET','HEAD'].includes(req.method())){mutations.push([req.method(),p]);return r.abort();}
  if(url.origin==='https://fonts.googleapis.com'&&p==='/css2')return r.fulfill({contentType:'text/css',body:''});
  if(url.origin==='https://cdn.discordapp.com'&&/^\/emojis\/\d{17,20}\.webp$/.test(p)&&req.resourceType()==='image')
    return r.fulfill({status:204,body:''});
  if(url.origin!==origin){offOrigin.push([url.origin,p]);return r.abort();}
  if(p==='/api/session')return r.fulfill({json:studio?{authenticated:true,user:{id:'123456789012345678',username:'Local editor',isAdmin:true}}:{authenticated:false,user:null}});
  if(p==='/api/admin/pages-editor')return r.fulfill({json:{bundle:configuration,activeBundle:configuration,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
  if(p==='/api/public/presentation')return r.fulfill({json:{...configuration,publicOrigin:origin,source:'published'}});
  if(p==='/api/public/gallery-artwork')return r.fulfill({json:{widget:{},banner:null}});
  if(p==='/api/public/heartbeat')return r.fulfill({json:{catalogVersion:23,presentationVersion:0}});
  if(p===target){n++;if(phase==='loading')await gate;
    if(phase==='error')return r.fulfill({status:503,json:{error:'Temporary fixture data failure'}});
    if(phase==='empty')return r.fulfill({json:{listings:[],catalogVersion:23}});
    if(phase==='archive')return r.fulfill({json:{...body,archiveFallback:true,archiveSavedAt:1796000000000}});
    return r.fulfill({json:body});
  }
  if(route==='home'&&p===gates[1])return r.fulfill({json:{listings:[{...listing,id:'2345678',name:wrongSource}]}});
  if(gates.includes(p))return r.fulfill({json:{listings:[]}});
  if(p.startsWith('/api/'))return r.fulfill({json:{}});
  return r.continue();
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>faults.push(e.message));
 await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
 await page.goto(origin+(studio?'/admin/pages?mode=studio&studioRoute=route-'+route:route==='home'?'/':'/features'),{waitUntil:'domcontentloaded'});
 if(studio)await page.getByTitle('Mobile 375px',{exact:true}).click();
 const view=!studio?page:route==='home'?page.frameLocator('iframe[title="Native Home page preview"], iframe[title^="Public page preview at"]'):page.frameLocator('iframe[title="Native Features page preview"]');
 return {ctx,page,view,reads:()=>n,set:s=>phase=s,release:s=>{phase=s;if(!stop++){openGate();}}};
}
