
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const prod='https://everfall-limited-watcher.itschase.workers.dev';
const port=Number(process.env.EF_WITNESS_PORT || 53789), local='http://127.0.0.1:'+port;
const allowed=new Set(['/api/public/presentation','/api/public/listings','/api/public/home-listings','/api/public/gallery-artwork','/api/public/heartbeat','/api/session']);
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-features-live-parity',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 await server.listen();
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
  for(const width of (process.env.EF_FEATURES_WIDTH ? [Number(process.env.EF_FEATURES_WIDTH)] : [1440,375])){
   const data=new Map(), writes=[], diagnostics=[]; let studio=false;
   const liveCtx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
   const localCtx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
   async function wire(context,origin,capture){
    await context.route('**/*',async r=>{
     const req=r.request(),url=new URL(req.url());
     if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+url.pathname);return r.abort();}
     if(url.origin!==origin)return r.abort();
     if(!capture && url.pathname.startsWith('/media/')) return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC0lEQVR42mP8/x8AAwMCAO+jJgAAAABJRU5ErkJggg==','base64')});
     if(!url.pathname.startsWith('/api/'))return r.continue();
     if(studio&&!capture && url.pathname==='/api/session')return r.fulfill({json:{authenticated:true,user:{id:'123456789012345678',username:'Synthetic Owner',isAdmin:true}}});
     if(studio&&!capture && url.pathname==='/api/admin/pages-editor'){
       const publicData=data.get('/api/public/presentation').body;
       const bundle={pages:publicData.pages,hero:publicData.hero,announcements:publicData.announcements,widgetDefault:publicData.widgetDefault,version:publicData.version,updatedAt:publicData.updatedAt};
       return r.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changedPages:[],changes:[]}}});
     }
     if(!allowed.has(url.pathname)){
      diagnostics.push(url.pathname);
      return r.fulfill({json:{}});
     }
     const key=url.pathname+url.search;
     if(!capture) {
      const fixture=data.get(key) || (url.pathname==='/api/public/home-listings' ? data.get('/api/public/listings') : undefined) || (url.pathname==='/api/public/gallery-artwork'?{status:200,body:{widget:{},banner:null}}:undefined);
      return fixture?r.fulfill({json:fixture.body,status:fixture.status}):r.fulfill({json:{}});
     }
     const result=await r.fetch({maxRedirects:0});
     const body=await result.json();
     data.set(key,{status:result.status(),body:url.pathname==='/api/session'?{
       authenticated:Boolean(body.authenticated),user:null,publicOrigin:body.publicOrigin
     }:body});
     return r.fulfill({response:result});
    });
   }
   await wire(liveCtx,prod,true);await wire(localCtx,local,false);
   async function capture(context,origin){
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-16T02:00:00Z'));
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/features',{waitUntil:'domcontentloaded',timeout:30000});
    await page.getByText('Preview Listing:',{exact:true}).waitFor();
    await page.waitForLoadState('networkidle',{timeout:3500}).catch(()=>{});
    const tabs=['In Stock','Sold Out','Live Widget'];
    const panels=[];
    for(const name of tabs){
      const tab=page.getByRole('tab',{name,exact:true}); await tab.click();
      const panel=page.getByRole('tabpanel'); await panel.waitFor();
      panels.push([name,(await panel.innerText()).replace(/^\s+|\s+$/g,''),await tab.getAttribute('aria-selected')]);
    }
    await page.getByRole('button',{name:'Next vehicle angle',exact:true}).click();
    const nextAngle=await page.getByRole('button',{name:/Select Slot \d+ image/}).evaluateAll(ns=>ns.map(n=>[n.getAttribute('aria-label'),n.getAttribute('aria-pressed'),n.className]).filter(x=>x[1]||x[2].includes('border-primary')));
    await page.getByRole('tab',{name:'In Stock',exact:true}).click();
    const layout=await page.locator('main').evaluate(main=>{
     const bound=e=>{const b=e.getBoundingClientRect();return [b.x,b.y+scrollY,b.width,b.height].map(Math.round);};
     return {
      headings:[...main.querySelectorAll('h1,h2,h3')].map(e=>[e.tagName,e.innerText.trim(),getComputedStyle(e).fontSize,bound(e)]),
      sections:[...main.children].map(e=>[e.tagName,bound(e)]),
      metadataWidth:[...main.querySelectorAll('h2')].find(h=>h.innerText.trim()==='Clear vehicle details')?.closest('section')?.firstElementChild?.getBoundingClientRect().width,
      links:[...main.querySelectorAll('a[href]')].map(e=>[e.innerText.trim(),e.getAttribute('href')]),
      buttons:[...main.querySelectorAll('button')].map(e=>e.getAttribute('aria-label')||e.innerText.trim()),
      widget:[...main.querySelectorAll('[data-preview-region="widget-heading"]')].at(-1)?.closest('.space-y-3')?.parentElement?.innerText,
      overflow:document.documentElement.scrollWidth>innerWidth
     };
    });
    await page.close();
    assert.deepEqual(errors,[]);
    return {panels,nextAngle,layout};
   }
   const live=await capture(liveCtx,prod);
   const mirror=await capture(localCtx,local);
   const p=data.get('/api/public/presentation')?.body;
   assert.equal(p.pages.features.showHeader,false, 'current authored live configuration explicitly hides header');
   assert.equal(live.layout.headings.some(h=>h[0]==='H1'),false,'native Features inherits hidden heading');
   assert.deepEqual(mirror.panels,live.panels,'three populated native output previews match');
   assert.deepEqual(mirror.nextAngle,live.nextAngle,'gallery next-angle control matches');
   assert.deepEqual(mirror.layout.links,live.layout.links,'exact links and destinations');
   assert.deepEqual(mirror.layout.buttons,live.layout.buttons,'exact visible/control structure');
   assert.deepEqual(mirror.layout.headings.map(h=>h.slice(0,3)),live.layout.headings.map(h=>h.slice(0,3)),'all native heading levels, text and typography');
   assert.equal(live.layout.overflow,false);assert.equal(mirror.layout.overflow,false);
   const divergence=live.layout.headings.map((h,i)=>[h[1],h[3],mirror.layout.headings[i][3]]).filter(x=>x[1].some((v,j)=>v!==x[2][j]));
   assert.deepEqual(divergence,[],'public native exact heading bounds');
   if(process.env.EF_FEATURES_AUTHORED && width===1440){
      const key='/api/public/presentation';
      const prior=data.get(key);
      const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
      const {projectPublicSite,publicSiteView}=require('../../src/publicSitePublication.ts');
      const graph=migratePresentationToGraph(prior.body);
      graph.documents['doc-features'].nodes['features-metadata_demo'].props.nativeFeaturesAppearance={width:'narrow',spacing:'compact',surface:'plain'};
      const body={...prior.body,...publicSiteView(projectPublicSite({...prior.body,graph})),source:'published'};
      data.set(key,{...prior,body:{...body,source:'current'}});
      const current=await capture(localCtx,local);
      assert.deepEqual(current.layout,mirror.layout,'non-published fixture does not apply authored style');
      data.set(key,{...prior,body});
      const authored=await capture(localCtx,local);
      assert.ok(authored.layout.metadataWidth<mirror.layout.metadataWidth);
      assert.deepEqual(authored.layout.links,mirror.layout.links);
      assert.deepEqual(authored.layout.buttons,mirror.layout.buttons);
      assert.deepEqual(authored.panels,mirror.panels);
      assert.deepEqual(authored.layout.headings.map(h=>h.slice(0,3)),mirror.layout.headings.map(h=>h.slice(0,3)));
      data.set(key,prior);
      assert.deepEqual((await capture(localCtx,local)).layout,mirror.layout);
      console.log(JSON.stringify({authoredMetadataWidth:authored.layout.metadataWidth,baselineMetadataWidth:mirror.layout.metadataWidth,rollback:'exact'}));
   }
   if(process.env.EF_FEATURES_STUDIO && width===375){
      studio=true;
      const page=await localCtx.newPage();
      await page.setViewportSize({width:1440,height:950});
      await page.clock.setFixedTime(new Date('2026-12-16T02:00:00Z'));
      await page.goto(local+'/admin/pages?mode=studio',{waitUntil:'domcontentloaded'});
      await page.getByLabel('Route and document').click();
      await page.getByRole('option',{name:/^\/features\b/}).click();
      await page.getByTitle('Mobile 375px',{exact:true}).click();
      const frame=page.frameLocator('iframe[title="Native Features page preview"]');
      const host=frame.locator('[aria-label="Native Features page preview"]').or(frame.locator('main')).last();
      await frame.getByText('Preview Listing:',{exact:true}).waitFor();
      const nativeStudio=await host.evaluate((main,origin)=>{
       const metric=e=>{const r=e.getBoundingClientRect();return [r.x,r.y+scrollY,r.width,r.height].map(Math.round);};
       return {widget:[...main.querySelectorAll('[data-preview-region="widget-heading"]')].at(-1)?.closest('.space-y-3')?.parentElement?.innerText,headings:[...main.querySelectorAll('h1,h2,h3')].map(e=>[e.tagName,e.innerText.trim(),getComputedStyle(e).fontSize,metric(e)]),width:document.documentElement.clientWidth,anchors:[...main.querySelectorAll('a[href]')].length,localMedia:[...main.querySelectorAll('img[src]')].filter(i=>{const u=new URL(i.src);return u.pathname.startsWith('/media/')&&u.origin===origin;}).length};
      },local);
      assert.equal(nativeStudio.width,375);
      const shape=nativeStudio.headings.map(h=>h.slice(0,3));
      const baseline=live.layout.headings.map(h=>h.slice(0,3));
      const geometry=baseline.map((item,i)=>[item[1],live.layout.headings[i][3],nativeStudio.headings[i]?.[3]]).filter(x=>x[1].some((v,j)=>v!==x[2]?.[j]));
      console.log(JSON.stringify({nativeStudioHeadingCount:shape.length,baselineHeadingCount:baseline.length,localMedia:nativeStudio.localMedia,geometry,widget:nativeStudio.widget===live.layout.widget?undefined:{studio:nativeStudio.widget,native:live.layout.widget}}));
      assert.deepEqual(shape,baseline,'native Studio heading hierarchy, text and font match');
      assert.deepEqual(geometry,[],'native Studio exact heading bounds');
      assert.equal(nativeStudio.widget,live.layout.widget,'widget preserves public effective display metadata');
      assert.ok(nativeStudio.localMedia>=8,'trusted canonical assets survive as isolated same-origin media');
      await page.getByTitle('Desktop preview',{exact:true}).click();
      await page.getByLabel('Desktop width',{exact:true}).selectOption('1280');
      const meta=frame.locator('h2').filter({hasText:'Clear vehicle details'});
      const widthOfMeta=()=>meta.evaluate(h=>h.closest('section').firstElementChild.getBoundingClientRect().width);
      await meta.waitFor();
      const oldWidth=await widthOfMeta();
      await page.locator('summary').filter({hasText:/^Features section appearance$/}).click();
      await page.locator('summary').filter({hasText:/^Metadata example$/}).click();
      const field=page.getByRole('group',{name:'Metadata example appearance'}).getByLabel(/^width$/i);
      await field.selectOption('narrow');
      await meta.waitFor();
      const newWidth=await widthOfMeta();
      assert.ok(newWidth<oldWidth,{oldWidth,newWidth});
      assert.equal(await meta.textContent(),'Clear vehicle details');
      await page.getByRole('button',{name:/^Undo:/}).click();
      assert.equal(await widthOfMeta(),oldWidth);
      console.log(JSON.stringify({studioWidthBefore:oldWidth,studioWidthAfter:newWidth,studioUndo:'exact'}));
      await page.close();
   }
   assert.deepEqual(writes,[]);
   console.log(JSON.stringify({width,headings:live.layout.headings.length,sections:live.layout.sections.length,tabs:live.panels.map(p=>p[0]),headingBoundsDifferences:divergence,unexpectedReadPaths:[...new Set(diagnostics)]}));
   await liveCtx.close();await localCtx.close();
  }
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
