const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const prod='https://everfall-limited-watcher.itschase.workers.dev';
const port=Number(process.env.EF_WITNESS_PORT || 53792), local='http://127.0.0.1:'+port;

const paths=new Set(['/api/public/presentation','/api/public/heartbeat','/api/public/home-listings','/api/public/listings','/api/session']);
const admit=p=>paths.has(p)||/^\/api\/public\/history\/\d{1,14}$/.test(p);
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-history-live-parity',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 const raw=await (await fetch(prod+'/api/public/home-listings')).json();
 const target=raw.listings.find(l=>(l.images||[]).length>1);
 assert.ok(target,'the live public archive contains a multi-photo vehicle');
 const mediaURL=new URL(target.images[0],prod); assert.equal(mediaURL.origin,prod); assert.ok(mediaURL.pathname.startsWith('/media/listings/'));
 const mediaResponse=await fetch(mediaURL,{redirect:'error'});
 assert.ok(mediaResponse.ok && mediaResponse.headers.get('content-type').startsWith('image/'));
 const pixel=Buffer.from(await mediaResponse.arrayBuffer()), mediaType=mediaResponse.headers.get('content-type');
 await server.listen();
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try {
  for(const width of (process.env.EF_HISTORY_WIDTH?[Number(process.env.EF_HISTORY_WIDTH)]:[1440,375])){
   const snapshot=new Map(), writes=[], unexpectedReads=[], privateReads=[]; let studio=false;
   const live=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
   const loopback=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
   async function wire(context,origin,isLive){
    await context.route('**/*',async route=>{
     const req=route.request(),url=new URL(req.url()),p=url.pathname;
     if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+p);return route.abort();}
     if(!isLive && (url.origin===local || url.origin===prod) && /^\/media\/listings\/\d+\//.test(p)) return route.fulfill({contentType:mediaType,body:pixel});
     if(url.origin!==origin)return route.abort();
     if(!isLive&&p.startsWith('/media/'))return route.fulfill({contentType:mediaType,body:pixel});
     if(!p.startsWith('/api/'))return route.continue();
     if(studio&&!isLive&&p==='/api/session')return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',username:'Synthetic Owner',isAdmin:true}}});
     if(studio&&!isLive&&p==='/api/admin/pages-editor'){
       const publicData=snapshot.get('/api/public/presentation')?.body;
       const bundle={pages:publicData.pages,hero:publicData.hero,announcements:publicData.announcements,widgetDefault:publicData.widgetDefault,version:publicData.version,updatedAt:publicData.updatedAt};
       return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changedPages:[],changes:[]}}});
     }
     if(studio&&!isLive&&p==='/api/public/gallery-artwork') return route.fulfill({json:{widget:{},banner:null}});
     if(studio&&!isLive&&p==='/api/history'){
       privateReads.push(p+url.search);
       const n=Number(url.searchParams.get('page')??1);
       return route.fulfill({json:{items:[target],counts:{all:18,inStock:3,soldOut:15},page:n,totalPages:2,total:15}});
     }
     if(studio&&!isLive&&p==='/api/listing-prices'){
       privateReads.push(p);return route.fulfill({json:{prices:{[target.id]:{amount:321.23,currency:'USD'}}}});
     }
     if(!admit(p)){unexpectedReads.push(p);return route.fulfill({status:401,json:{error:'No private requests in fixture'}});}
     const key=p+url.search;
     if(!isLive){const value=snapshot.get(key) || (p==='/api/public/listings'||p==='/api/public/home-listings'?{body:raw,status:200}:undefined);return value?route.fulfill({json:value.body,status:value.status}):route.fulfill({json:{}});}
     const response=await route.fetch({maxRedirects:0});
     const body=await response.json();
     snapshot.set(key,{status:response.status(),body:p==='/api/session'?{authenticated:false,user:null,publicOrigin:body.publicOrigin,creatorProfile:body.creatorProfile}:body});
     return route.fulfill({response});
    });
   }
   await wire(live,prod,true);await wire(loopback,local,false);
   const query='?q=archive&status=sold_out&page=2';
   const normalizeHref=(url,origin)=>url?.replace(origin,'');
   const signature=(node)=>node.evaluate(el=>{
    const box=n=>{const b=n.getBoundingClientRect();return [b.x,b.y+scrollY,b.width,b.height].map(Math.round);};
    const a=n=>n.getAttribute('aria-label')||n.innerText.trim();
    return {h:[...el.querySelectorAll('h1,h2,h3,h4')].map(x=>[x.tagName,x.innerText.trim(),getComputedStyle(x).fontSize,box(x)]),
      t:el.innerText,
      links:[...el.querySelectorAll('a[href]')].map(x=>[a(x),x.getAttribute('href')]),
      buttons:[...el.querySelectorAll('button')].map(x=>[a(x),x.disabled]),
      overflow:document.documentElement.scrollWidth>innerWidth};
   });
   async function capture(context,origin){
      const page=await context.newPage();const errors=[];
      await page.clock.setFixedTime(new Date('2026-12-16T02:00:00Z'));
      page.on('pageerror',e=>errors.push(e.message));
      const gatePath=origin+'/history'+query;
      await page.goto(gatePath,{waitUntil:'domcontentloaded'});
      const gate=page.getByRole('heading',{name:'Sign In to Continue',exact:true});
      await gate.waitFor();
      assert.equal(await page.getByRole('button',{name:'Sign in with Discord',exact:true}).count(),1);
      const gateSig=await signature(page.locator('body'));
      await page.goto(origin+'/history/'+target.id+query,{waitUntil:'domcontentloaded'});
      const heading=page.getByRole('heading',{name:target.name,exact:true});
      await heading.waitFor();
      const main=page.locator('main');
      const detailSig=await signature(main);
      const currentIndex=()=>main.getByText(/^\d+ \/ \d+$/);
      const old=await currentIndex().first().innerText();
      await main.getByRole('button',{name:'Next vehicle image',exact:true}).click();
      const next=await currentIndex().first().innerText();
      assert.notEqual(next,old);
      await main.getByRole('button',{name:'View image 1 of '+target.name,exact:true}).click();
      assert.equal(await currentIndex().first().innerText(),old);
      await main.getByRole('button',{name:'Close expanded vehicle listing',exact:true}).click();
      await page.waitForURL(u=>u.pathname==='/history');
      assert.deepEqual(['q','status','page'].map(k=>new URL(page.url()).searchParams.get(k)),['archive','sold_out','2']);
      await page.getByRole('heading',{name:'Sign In to Continue',exact:true}).waitFor();
      await page.goto(origin+'/history/99999999999999'+query,{waitUntil:'domcontentloaded'});
      await page.getByRole('heading',{name:'Historical Listing Not Found',exact:true}).waitFor();
      const missingSig=await signature(page.locator('main'));
      const returnLink=page.getByRole('link',{name:'Return to Drop History',exact:true});
      const dest=new URL(await returnLink.getAttribute('href'),origin);
      assert.deepEqual([dest.pathname,...['q','status','page'].map(k=>dest.searchParams.get(k))],['/history','archive','sold_out','2']);
      for(const sig of [gateSig,detailSig,missingSig])sig.links=sig.links.map(([label,href])=>[label,normalizeHref(href,origin)]);
      assert.deepEqual(errors,[]);
      await page.close();
      return {gateSig,detailSig,missingSig,gallery:[old,next]};
   }
   const native=await capture(live,prod);
   const mirror=await capture(loopback,local);
   assert.deepEqual(mirror,native);
   if(process.env.EF_HISTORY_STUDIO && width===375){
      studio=true;
      const page=await loopback.newPage();
      await page.setViewportSize({width:1440,height:950});
      await page.clock.setFixedTime(new Date('2026-12-16T02:00:00Z'));
      await page.goto(local+'/admin/pages?mode=studio',{waitUntil:'domcontentloaded'});
      const choose=async re=>{
        await page.getByLabel('Route and document').click();
        await page.getByRole('option',{name:re}).click();
      };
      await choose(/^\/history(?!\/)/);
      await page.getByTitle('Mobile 375px',{exact:true}).click();
      const browse=page.frameLocator('iframe[title="Native History page preview"]');
      await browse.getByRole('heading',{name:'Sign In to Continue',exact:true}).waitFor();
      assert.deepEqual(privateReads,[],'anonymous simulator never fetches real restricted History/prices');
      await choose(/^\/history\//);
      const idInput=page.getByLabel('Preview another package ID',{exact:true});
      await idInput.fill(target.id);
      await page.getByRole('button',{name:'Preview package',exact:true}).click();
      const detail=page.frameLocator('iframe[title="Native vehicle detail preview"]');
      await detail.getByRole('heading',{name:target.name,exact:true}).waitFor();
      const savedLink=await page.getByRole('link',{name:'Open saved draft preview in a new tab',exact:true}).getAttribute('href');
      const savedURL=new URL(savedLink,local);
      assert.equal(savedURL.pathname,'/admin/pages');
      assert.equal(savedURL.searchParams.get('vehicle'),target.id);
      assert.equal(savedURL.searchParams.get('savedPreview'),'route-history-detail');
      assert.deepEqual([...savedURL.searchParams.keys()].sort(),['savedPreview','vehicle']);
      const sig=await signature(detail.locator('main'));
      assert.deepEqual(sig.h,native.detailSig.h,'375px native detail heading geometry') ;
      assert.deepEqual(sig.buttons.map(x=>x[0]),native.detailSig.buttons.map(x=>x[0]),'read-only native detail button appearances');
      assert.equal(sig.overflow,false);
      await detail.getByRole('button',{name:'Next vehicle image',exact:true}).click();
      assert.equal(await detail.getByText(/^2 \/ \d+$/).first().isVisible(),true);
      await detail.getByRole('button',{name:'View image 1 of '+target.name,exact:true}).click();
      assert.equal(await detail.getByText(/^1 \/ \d+$/).first().isVisible(),true);
      assert.deepEqual(privateReads,[],'public detail and gallery still never fetch protected feeds or prices');
      await page.locator('[data-tree-node-id="history-detail-root"]').click();
      const showGallery=page.getByRole('switch',{name:'Show gallery',exact:true});
      assert.equal(await showGallery.getAttribute('aria-checked'),'true');
      await showGallery.click();
      await detail.getByRole('button',{name:'Next vehicle image',exact:true}).waitFor({state:'hidden'});
      await page.getByRole('button',{name:/^Undo:/}).click();
      await detail.getByRole('button',{name:'Next vehicle image',exact:true}).waitFor();
      assert.equal(await showGallery.getAttribute('aria-checked'),'true');
      await idInput.fill('99999999999999');
      await page.getByRole('button',{name:'Preview package',exact:true}).click();
      await detail.getByRole('heading',{name:'Historical Listing Not Found',exact:true}).waitFor();
      console.log(JSON.stringify({studio:'native guest browse/detail',exactPackage:target.id,headingGeometry:'exact 375px',gallery:'interactive plus Show gallery / Undo',missing:'passed',privateReads}));
      await choose(/^\/history(?!\/)/);
      const scenarios=page.getByRole('group',{name:'Preview scenarios'});
      if(!(await scenarios.isVisible())) await page.locator('summary').filter({hasText:/^Preview scenarios$/}).click();
      await scenarios.getByRole('button',{name:'Signed-in member',exact:true}).click();
      await browse.getByRole('tab',{name:'Sold Out (15)'}).click();
      await browse.getByPlaceholder('Search by vehicle name or ID...').fill('fixture query');
      await page.waitForTimeout(500);
      assert.ok(privateReads.some(s=>s.includes('q=fixture+query')&&s.includes('status=sold_out')));
      await browse.getByRole('button',{name:'Next',exact:true}).click();
      await browse.getByText('Page 2 of 2 (15 listings)',{exact:true}).waitFor();
      await browse.getByRole('button',{name:target.name,exact:true}).click();
      await browse.getByRole('heading',{name:target.name,exact:true}).waitFor();
      await browse.getByText(/\$321\.23/).waitFor();
      await browse.getByRole('button',{name:'Close expanded vehicle listing',exact:true}).click();
      await browse.getByPlaceholder('Search by vehicle name or ID...').waitFor();
      assert.equal(await browse.getByPlaceholder('Search by vehicle name or ID...').inputValue(),'fixture query');
      assert.ok(new URL(page.url()).pathname==='/admin/pages');
      console.log(JSON.stringify({studioMember:'isolated loopback authenticated session only',filterAndPage:'preserved',openClose:'inside iframe',price:'authorized fixture only'}));
      await page.close();
   }
   assert.deepEqual(writes,[]);
   assert.deepEqual(unexpectedReads,[]);
   assert.equal(native.detailSig.overflow,false);
   console.log(JSON.stringify({width,gate:'unchanged',detail:native.detailSig.h.map(x=>x[1]),gallery:native.gallery,missing:'exact',rollback:'not run on live'}));
   await live.close();await loopback.close();
  }
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
