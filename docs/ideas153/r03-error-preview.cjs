const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {nativeErrorLayoutVariants: variants}=require('../../src/shared/nativeErrorLayout.ts');
const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
const candidates=['not_found','denied','unavailable'];
const port=Number(process.env.EF_WITNESS_PORT||53991),origin='http://127.0.0.1:'+port;
const bundle=createDefaultPresentationConfig();
const active={...bundle,graph:migratePresentationToGraph(bundle)};
const saved={...bundle,graph:structuredClone(active.graph)};
const anchor=(graph,kind)=>graph.documents[variants[kind].documentId].nodes[variants[kind].nodeId];
// A persisted draft differs from Active. A synthetic root, although still visible
// to the raw inspector, may not impose its card styling on any visitor preview.
anchor(saved.graph,'not_found').props.nativeErrorLayout={spacing:'compact'};
Object.assign(anchor(saved.graph,'denied'),{originTag:'synthetic_fixture'});
anchor(saved.graph,'denied').props.nativeErrorLayout={spacing:'spacious',alignment:'center'};
const frame='iframe[title^="Public page preview at"]';
const faults=[];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of [375,1280]){
   const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:width===375?2:1,serviceWorkers:'block',reducedMotion:'reduce'});
   let publicDraft=false;
   await context.route('**/*',async route=>{
    const q=route.request(),u=new URL(q.url());
    if(u.origin!==origin)return route.abort();
    if(!['GET','HEAD'].includes(q.method())){faults.push('write '+q.method()+' '+u.pathname);return route.abort();}
    if(u.pathname==='/api/session')return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Local editor'}}});
    if(u.pathname==='/api/admin/pages-editor')return route.fulfill({json:{bundle:saved,activeBundle:active,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
    if(u.pathname==='/api/public/presentation')return route.fulfill({json:{...publicSiteView(projectPublicSite(publicDraft?saved:active)),source:'published',publicOrigin:origin}});
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{listings:[]}});
    return route.continue();
   });
   const editor=await context.newPage(),visitor=await context.newPage();
   for(const page of [editor,visitor]){page.setDefaultTimeout(12000);page.on('pageerror',e=>faults.push(e.message));}
   await visitor.setViewportSize({width,height:640});
   for(const kind of candidates){
    const spec=variants[kind];
    await editor.setViewportSize({width:1440,height:900});
    await editor.goto(origin+'/admin/pages?mode=studio&studioRoute='+spec.routeId);
    if(width===375)await editor.getByTitle('Mobile 375px',{exact:true}).click();
    else await editor.getByLabel('Desktop width',{exact:true}).selectOption('1280');
    const current=editor.frameLocator(frame);
    publicDraft=false;
    await visitor.goto(origin+'/_errors/'+spec.status);
    const published=await metrics(visitor);
    publicDraft=true;
    await visitor.reload();
    const unaffected=await metrics(visitor);
    if(kind==='denied')assert.deepEqual(unaffected,published,'synthetic anchor cannot affect published error');
    if(kind==='not_found')assert.notEqual(unaffected.padding,published.padding);
    assert.deepEqual(await metrics(current),unaffected,'Working preview should use visitor projection: '+kind);
    const savedLink=await editor.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
    if(kind==='not_found'){
     await editor.getByText('HTTP 404 fallback layout',{exact:true}).click();
     await editor.getByLabel('Section spacing',{exact:true}).selectOption('spacious');
     assert.equal((await metrics(current,m=>m.padding==='32px')).padding,'32px');
    }
    await editor.getByRole('button',{name:'Compare',exact:true}).click();
    const baseline=editor.locator('[aria-label="Baseline native error preview"]').locator('iframe').contentFrame();
    const draft=editor.locator('[aria-label="Draft native error preview"]').locator('iframe').contentFrame();
    assert.deepEqual(await metrics(baseline),published);
    await editor.getByLabel('Compare draft with').selectOption('saved');
    assert.deepEqual(await metrics(baseline,m=>m.padding===unaffected.padding),unaffected);
    const working=await metrics(draft,m=>kind!=='not_found'||m.padding==='32px');
    if(kind==='not_found'){
     assert.equal(working.padding,'32px');
     assert.equal(working.copy,published.copy);
     assert.deepEqual(working.actions,published.actions);
    }else assert.deepEqual(working,unaffected);
    await editor.setViewportSize({width,height:900});
    await editor.goto(origin+savedLink);
    const privateFrame=editor.frameLocator(frame);
    const toolbar=editor.locator('header').first();
    async function sameAsVisitor(height){
     const expectedHeight=Math.floor(height-(await toolbar.boundingBox()).height);
     await visitor.setViewportSize({width,height:expectedHeight});
     const expected=await metrics(visitor);
     const actual=await metrics(privateFrame,m=>m.vh===expectedHeight && m.vw===width && m.padding===expected.padding);
     assert.equal(actual.vh,expectedHeight);
     assert.deepEqual(actual,expected,'Saved visitor frame has its actual available CSS viewport: '+kind);
     return actual;
    }
    const before=await sameAsVisitor(900);
    const after=await (async()=>{await editor.setViewportSize({width,height:560});return sameAsVisitor(560);})();
    assert.equal(after.vw,width);
    assert.ok(after.y<before.y-100,'centering oracle detects unrefreshed iframe height after resizing');
    await visitor.setViewportSize({width,height:640});
   }
   await context.close();
   console.log('PASS 403/404/503 public, Working, both Compare baselines, private Saved and live height resize at '+width+' CSS px.');
  }
  assert.deepEqual(faults,[]);
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function metrics(scope,ready=()=>true){
 const main=scope.locator('main');
 const read=()=>main.evaluate(async m=>{
   const d=m.ownerDocument,w=d.defaultView,card=m.firstElementChild,h=m.querySelector('h1');
   await d.fonts.ready;
   const face=(await d.fonts.load('600 20px "Plus Jakarta Sans"',h.innerText))[0];
   const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100);};
   const bounds=rect(card);
   return {copy:m.innerText,actions:[...m.querySelectorAll('a,button')].map(x=>[x.tagName,x.innerText,x.getAttribute('href')]),
     width:bounds[2],y:bounds[1],height:bounds[3],heading:rect(h),padding:w.getComputedStyle(card).padding,
     layoutReady:w.getComputedStyle(m).display==="flex" && w.getComputedStyle(m).padding==="20px", loaded:face?.status==='loaded',vw:w.innerWidth,vh:w.innerHeight,dpr:w.devicePixelRatio,
     chrome:d.querySelectorAll('header,footer').length,overflow:d.documentElement.scrollWidth>w.innerWidth};
 });
 let previous='',count=0;
 for(let i=0;i<110;i++){
  const now=await read(),json=JSON.stringify(now);
  count=json===previous?count+1:0;previous=json;
  if(count===3&&now.loaded&&now.layoutReady&&now.chrome===0&&!now.overflow&&ready(now))return now;
  await new Promise(resolve=>setTimeout(resolve,55));
 }
 throw new Error('Error layout failed to settle: '+previous);
}
