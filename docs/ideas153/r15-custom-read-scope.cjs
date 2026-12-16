// Offline witness for native custom article catalog read scope.
const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_CORE||'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite, publicSiteView}=require('../../src/publicSitePublication.ts');
const origin='http://127.0.0.1:'+Number(process.env.EF_WITNESS_PORT||53994);
const port=Number(new URL(origin).port);
const live=createDefaultPresentationConfig();
const start='Custom stable intro'; const liveCopy='Published second paragraph.';
const vehicle='Authoritative public custom fixture vehicle';
const record={id:'2468135',name:vehicle,description:'Record-provided summary.',url:'https://example.invalid/vehicle',images:[],detectedAt:1796000000000,isAvailable:true,price:987.65,priceAmount:987.65};
const section={id:'fixture-section',title:'Custom fixture section',body:'Published first paragraph.\n\n'+liveCopy,buttonLabel:'Read the fixture',buttonUrl:'/about',enabled:true,kind:'text',after:'end',spacing:'standard',alignment:'left',style:'bordered'};
const variant=(id,opts={})=>({id,slug:id,title:'Fixture '+id,description:start,enabled:true,sections:[section],...opts});
live.pages.site.customPages=[variant('fixture-public'),variant('fixture-hidden',{enabled:false}),variant('fixture-member'),variant('fixture-minimal')];
live.graph=migratePresentationToGraph(live);
const routes=live.graph.routes;
routes['route-custom-fixture-member'].minAudience='member';
live.graph.shells['shell-fixture-minimal']={...live.graph.shells['shell-public'],id:'shell-fixture-minimal',kind:'minimal'};
routes['route-custom-fixture-minimal'].shellId='shell-fixture-minimal';
const publicDoc=live.graph.documents['doc-custom-fixture-public'];
const home=live.graph.documents['doc-home'].nodes;
const nodeIds=Object.keys(home).filter(id=>id==='home-listings-collection'||id==='home-listings-item-template'||id.startsWith('home-listings-card'));
for(const id of nodeIds){
 const n=structuredClone(home[id]);n.id='fixture-bound-'+id;n.originTag='authored';
 if(id==='home-listings-collection'){n.parentId=null;n.slotName='root';n.order=publicDoc.rootNodeIds.length;publicDoc.rootNodeIds.push(n.id);}
 else n.parentId='fixture-bound-'+n.parentId;
 publicDoc.nodes[n.id]=n;
}

const cases = [
  {path:'/not-a-real-fixture-route'},
  {path:'/pages/fixture-hidden'},
  {path:'/pages/fixture-member'},
  {path:'/pages/fixture-minimal', heading:'Fixture fixture-minimal', minimal:true},
  {path:'/pages/fixture-public', heading:'Fixture fixture-public', bound:true},
  {path:'/pages/fixture-public', heading:'Fixture fixture-public', legacy:true},
  {path:'/pages/fixture-public', heading:'Fixture fixture-public', legacy:true, dynamic:true},
];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   cacheDir:'node_modules/.vite-r15-custom-read',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try {
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
    'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of [375,1280]) for(const item of cases){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const reads=[], errors=[], writes=[];
   try {
    const legacy = structuredClone(live);
    delete legacy.graph;
    if(item.dynamic)legacy.pages.site.customPages[0].sections=[{...section,id:'legacy-latest',kind:'latest_drops',buttonLabel:'',buttonUrl:''}];
    const snapshot={source:'published',publicOrigin:origin,
      ...publicSiteView(projectPublicSite(item.legacy?legacy:live))};
    await context.route('**/*',async route=>{
     const request=route.request(), url=new URL(request.url()), p=url.pathname;
     if(!['GET','HEAD'].includes(request.method())){writes.push([request.method(),p]);return route.abort();}
     if(url.origin!==origin)return route.abort();
     if(p.startsWith('/api/'))reads.push(p);
     if(p==='/api/public/presentation'){
      await new Promise(resolve=>setTimeout(resolve,200));
      return route.fulfill({json:snapshot});
     }
     if(p==='/api/session')return route.fulfill({json:{authenticated:false,user:null}});
     if(p==='/api/public/home-listings' && item.dynamic)return route.fulfill({json:{listings:[record]}});
     if(p==='/api/public/heartbeat' && item.dynamic)return route.fulfill({json:{totalCount:1,availableCount:1}});
     if(p==='/api/public/listings')return route.fulfill({json:{listings:[record]}});
     if(p.startsWith('/api/'))return route.fulfill({json:{}});
     return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+item.path,{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:item.heading||'This page could not be found',exact:true}).waitFor();
    if(item.bound||item.dynamic)await page.getByText(vehicle,{exact:true}).first().waitFor();
    await page.waitForLoadState('networkidle');
    const catalog=reads.filter(path=>path==='/api/public/listings');
    if(item.bound||item.minimal)assert.ok(catalog.length>0,JSON.stringify({width,item,reads}));
    else assert.equal(catalog.length,0,JSON.stringify({width,item,reads}));
    if(item.dynamic)assert.ok(reads.includes('/api/public/home-listings'));
    assert.ok(!reads.some(path=>/^(?:\/api\/(?:history|listing-prices|admin))/.test(path)),JSON.stringify(reads));
    if(item.minimal)assert.equal(await page.locator("footer").count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
    console.log('PASS',width,item.legacy?'legacy':item.path,reads.filter(path=>path==='/api/public/listings').length,'catalog reads');
   } finally {await context.close();}
  }
 } finally {await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
