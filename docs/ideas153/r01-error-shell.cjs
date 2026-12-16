const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const {executeSetNativeErrorLayout}=require('../../src/shared/graphCommands.ts');
const bundle=createDefaultPresentationConfig();
const origin='http://127.0.0.1:53990';
const variants=[[403,'Access Restricted'],[404,'This page could not be found'],[503,'This page could not be loaded']];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   server:{host:'127.0.0.1',port:53990,strictPort:true,hmr:false}});
 let browser; const faults=[];
 try {
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of [375,1280]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
   page.setDefaultTimeout(15000);
   page.on('pageerror',error=>faults.push(error.message));
   let graph;
   await page.context().route('**/*', async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(!['GET','HEAD'].includes(req.method())){faults.push('unexpected write '+req.method());return route.abort();}
    if(url.pathname==='/api/public/presentation')return route.fulfill({json:{source:'published',...publicSiteView(projectPublicSite({...bundle,graph}))}});
    if(url.pathname.startsWith('/api/')){faults.push('unexpected API '+url.pathname);return route.abort();}
    return route.continue();
   });
   async function measure(status,label){
    await page.goto(origin+'/_errors/'+status,{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:label,exact:true}).waitFor();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('header,footer').count(),0);
    return page.locator('main').evaluate(async main=>{
     await main.ownerDocument.fonts.ready;
     const box=n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round);};
     return {copy:main.innerText,box:box(main.firstElementChild),
       actions:[...main.querySelectorAll('a,button')].map(x=>[x.tagName,x.innerText,x.getAttribute('href')])};
    });
   }
   const original={};
   for(const [status,label] of variants)original[status]=await measure(status,label);
   graph=migratePresentationToGraph(bundle);
   for(const [status,label] of variants)assert.deepEqual(await measure(status,label),original[status]);
   const authored=executeSetNativeErrorLayout(graph,{kind:'not_found',documentId:'doc-error-not-found',field:'width',value:'narrow'});
   assert.ok(authored.ok);
   graph=authored.graph;
   const edited=await measure(404,variants[1][1]);
   assert.equal(edited.copy,original[404].copy);
   assert.deepEqual(edited.actions,original[404].actions);
   if(width===1280)assert.ok(edited.box[2]<original[404].box[2]);
   for(const [status,label] of variants.filter(([status])=>status!==404))assert.deepEqual(await measure(status,label),original[status]);
   await page.context().close();
   console.log('PASS chrome-free 403/404/503 untouched and scoped 404 edit at',width);
  }
  assert.deepEqual(faults,[]);
 } finally {await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
