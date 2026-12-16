const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const prod='https://everfall-limited-watcher.itschase.workers.dev',port=Number(process.env.EF_WITNESS_PORT||53803),local='http://127.0.0.1:'+port;
const pages=['/about','/terms-of-service','/privacy-policy'];
const endpoints=new Set(['/api/public/presentation','/api/session','/api/public/gallery-artwork','/api/public/listings','/api/public/home-listings','/api/public/heartbeat']);
const freeze=new Date('2026-12-16T03:00:00Z');
function signature(node){
 return node.evaluate(root=>{
  const box=n=>{const r=n.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height].map(Math.round);};
  const visible=n=>n.getClientRects().length>0;
  const normalize=href=>href?.replace(location.origin,'').replace('https://everfall-limited-watcher.itschase.workers.dev','');
  return {copy:root.innerText,headings:[...root.querySelectorAll('h1,h2,h3,h4')].filter(visible).map(n=>[n.tagName,n.innerText,getComputedStyle(n).fontSize,box(n)]),links:[...root.querySelectorAll('a[href]')].filter(visible).map(n=>[n.innerText||n.getAttribute('aria-label'),normalize(n.getAttribute('href')),n.target]),media:[...root.querySelectorAll('img')].filter(visible).map(n=>[n.alt,box(n)]),overflow:document.documentElement.scrollWidth>innerWidth};
 });
}
async function contact(scope){
 const email=scope.getByTitle('Select email address',{exact:true});
 const selected=()=>email.evaluate(n=>n.ownerDocument.defaultView.getSelection().toString());
 if(!(await email.count())) return;
 const address=await email.textContent();
 await email.click();assert.equal(await selected(),address,'click selects whole existing email');
 await email.evaluate(n=>n.ownerDocument.defaultView.getSelection().removeAllRanges());
 await email.press('Enter');assert.equal(await selected(),address,'keyboard selects whole existing email');
 const widths=await scope.locator('main').evaluate(el=>{const title=[...el.querySelectorAll('h2,h3')].find(n=>n.innerText==='Contact Chase'); const card=title?.closest('section')?.querySelector('[data-slot=card]');const policy=el.querySelector('[data-slot=card]');return card&&policy?[Math.round(card.getBoundingClientRect().width),Math.round(policy.getBoundingClientRect().width)]:null;});
 assert.ok(widths,'policy uses the existing creator card');assert.equal(widths[0],widths[1],'policy and creator cards align');
 return {address,widths};
}
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-editorial-live-parity',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 await server.listen();
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRHkAAAAASUVORK5CYII=','base64'); const reads=new Map(),writes=[],unknown=[],studioMedia=[];let studio=false;
 try{
  for(const width of (process.env.EF_EDITORIAL_WIDTH?[Number(process.env.EF_EDITORIAL_WIDTH)]:[1440,375])){
   function record(v){return {status:v.status(),contentType:v.headers()['content-type'],body:v.body()};}
   async function fresh(origin){
    const ctx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
    await ctx.route('**/*',async route=>{
     const req=route.request(),url=new URL(req.url()),p=url.pathname;
     if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+p);return route.abort();}
     if(url.origin==='https://cdn.discordapp.com' && req.resourceType()==='image'){
      if(studio && req.frame().parentFrame()){
       const headers=await req.allHeaders();
       studioMedia.push([p,headers.referer,headers.cookie]);
      }
      return route.fulfill({contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'},body:pixel});
     }
     if(url.origin!==origin)return route.abort();
     if(!p.startsWith('/api/')&&!p.startsWith('/media/'))return route.continue();
     if(studio&&origin===local&&p==='/api/session'){const body=JSON.parse(await reads.get(p).body);return route.fulfill({json:{...body,authenticated:true,user:{id:'123456789012345678',username:'Synthetic Owner',isAdmin:true}}});}
     if(studio&&origin===local&&p==='/api/admin/pages-editor'){const body=JSON.parse(await reads.get('/api/public/presentation').body);const bundle={pages:body.pages,hero:body.hero,announcements:body.announcements,widgetDefault:body.widgetDefault,version:body.version,updatedAt:body.updatedAt};return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changedPages:[],changes:[]}}});}
     if(!endpoints.has(p)&&!p.startsWith('/media/')){unknown.push(p);return route.fulfill({status:401,json:{error:'Private requests denied in this fixture'}});}
     const key=p+url.search;
     if(origin===local){
      const cached=reads.get(key);
      return cached?route.fulfill({status:cached.status,contentType:cached.contentType,body:await cached.body}):route.fulfill({json:{}});
     }
     const response=await route.fetch({maxRedirects:0});
     reads.set(key,record(response));return route.fulfill({response});
    });
    return ctx;
   }
   const live=await fresh(prod), replay=await fresh(local);
   async function capture(ctx,origin,path){
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(freeze);
    const res=await page.goto(origin+path,{waitUntil:'domcontentloaded'});
    assert.equal(res.status(),200);
    await page.locator('main').waitFor();
    if(path!=='/about')await page.locator('main').getByText(/^Effective:/).waitFor();
    await page.locator('footer').waitFor();
    await page.waitForLoadState('networkidle');
    await page.evaluate(()=>document.fonts.ready);
    const main=await signature(page.locator('main')),footer=await signature(page.locator('footer'));
    const selection=await contact(page);
    assert.equal(main.overflow,false);
    assert.deepEqual(errors,[]);
    await page.close();
    return {main,footer,selection};
   }
   const baseline={};
   for(const path of pages){
    const a=await capture(live,prod,path),b=await capture(replay,local,path);baseline[path]=a;
    assert.deepEqual(b,a,'exact live and local native copy/geometry/links '+path+' @ '+width);
    console.log(width,path,a.main.headings.length,'headings;',a.main.links.length,'links;',a.footer.links.length,'footer links; contact',Boolean(a.selection),a.selection?.widths);
   }
   if(process.env.EF_EDITORIAL_STUDIO){studio=true; await testStudio(replay,baseline,width);}
   studio=false;await live.close();await replay.close();
  }
  assert.deepEqual(writes,[]);assert.deepEqual(unknown,[]); if(process.env.EF_EDITORIAL_STUDIO){assert.ok(studioMedia.length,'public preview artwork loaded'); assert.ok(studioMedia.some(([p])=>p.startsWith('/banners/')),'same public creator banner requested by frame'); assert.ok(studioMedia.some(([p])=>p.startsWith('/avatars/')),'same public creator avatar requested by frame'); assert.ok(studioMedia.every(([,r,c])=>!r&&!c),'frame sends no referrer or cookie to public artwork CDN');}
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function testStudio(ctx,baseline,width){
 const page=await ctx.newPage(); await page.setViewportSize({width:1440,height:950});
 await page.clock.setFixedTime(freeze);await page.goto(local+'/admin/pages?mode=studio',{waitUntil:'domcontentloaded'});
 await page.getByLabel('Route and document').waitFor();
 for(const path of pages){
  await page.getByLabel('Route and document').click();
  await page.getByRole('option',{name:new RegExp('^'+path+'(?:$|\\s)')}).click();
  if(width===375)await page.getByTitle('Mobile 375px',{exact:true}).click();
  const title=path==='/about'?'Native About page preview':path==='/terms-of-service'?'Native Terms of Service preview':'Native Privacy Policy preview';
  const iframe=page.frameLocator('iframe[title="'+title+'"]');
  const expected=baseline[path];
  await iframe.locator('main').waitFor();await iframe.locator('footer').waitFor();
  const main=await signature(iframe.locator('main')),footer=await signature(iframe.locator('footer'));
  assert.equal(main.copy,expected.main.copy,path+' exact approved copy');
  assert.equal(footer.copy,expected.footer.copy,path+' unchanged footer');
  const comparable=({headings})=>headings.map(([tag,copy,font,[x,y,w,h]])=>[tag,copy,font,y,w,h]);
  assert.deepEqual(comparable(main),comparable(expected.main),path+' headings and geometry');
  assert.equal(main.overflow,false);
  assert.deepEqual(await contact(iframe),expected.selection);
  if(path==='/terms-of-service'){
   await page.locator('summary').filter({hasText:/^Terms page layout$/}).click();
   await page.getByLabel('Section spacing',{exact:true}).selectOption('compact');
   await iframe.locator('main .py-8').waitFor();
   const changed=await signature(iframe.locator('main'));
   assert.equal(changed.copy,main.copy,'layout mutation never changes approved Terms content');
   assert.notEqual(changed.headings[0][3][1],main.headings[0][3][1]);
   await page.getByRole('button',{name:/^Undo:/}).click();
   await iframe.locator('main .py-8').waitFor({state:'detached'});
   assert.deepEqual(await signature(iframe.locator('main')),main,'Undo exact restores disclaimer and layout');
  }
  console.log(width,'Studio',path,'exact copy, heading geometry, footer and email');
 }
 await page.getByRole('button',{name:'Compare',exact:true}).click();
 const compare=page.locator('iframe[title="Native Privacy Policy preview"]');
 await compare.nth(1).waitFor();
 assert.equal(await compare.count(),2,'compare has native baseline and draft frames');
 for(const n of [0,1])assert.equal((await signature(compare.nth(n).contentFrame().locator('main'))).copy,baseline['/privacy-policy'].main.copy);
 const href=await page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
 assert.equal(href,'/admin/pages?savedPreview=route-privacy');
 const saved=await ctx.newPage();
 await saved.clock.setFixedTime(freeze);await saved.goto(local+href,{waitUntil:'domcontentloaded'});
 const frame=saved.locator('iframe[title="Native Privacy Policy preview"]');
 await frame.waitFor();
 assert.equal(await saved.locator('iframe').count(),1,'standalone saved preview has only the native frame');
 const savedDoc=frame.contentFrame();
 assert.equal((await signature(savedDoc.locator('main'))).copy,baseline['/privacy-policy'].main.copy);
 assert.equal(await savedDoc.locator('iframe').count(),0,'no nested preview frame');
 await saved.close();await page.close();
}
