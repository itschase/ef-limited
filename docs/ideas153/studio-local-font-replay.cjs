// Local R03 witness for real fonts, card spacing and CSS viewport parity.
const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_CORE||'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const port=Number(process.env.EF_WITNESS_PORT||53969),origin='http://127.0.0.1:'+port;
const bundle=createDefaultPresentationConfig();
bundle.hero.autoRotate=false;
// Do not conflate typography with the separately reported unconfigured
// community CTA visibility discrepancy between live and preview.
bundle.pages.home.showCommunity=false;
const carousel='main .snap-mandatory';
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/axQAAAAASUVORK5CYII=';
const cards=Array.from({length:3},(_,i)=>({id:String(8400001+i),name:'Fixture vehicle '+(i+1),isAvailable:i%2===0,
  images:[image],description:'Synthetic.',detectedAt:1796000000000-i,url:origin+'/fixture/record/'+i}));
const sample='Label Home 2026: quick WAVE and www';
const paths={sans:'/assets/fonts/plus-jakarta-sans-latin.woff2',mono:'/assets/fonts/jetbrains-mono-latin.woff2'};
const frames='iframe[title^="Public page preview at"],iframe[title="Native Home page preview"]';
const widths=[375,768,1280];
const mutation=[],externalFont=[],errors=[],asset=[],blockedFont=[];
(async()=>{
 const server=process.env.EF_FONT_BUILT==='1' ? createBuiltServer() : await createDevServer();
 let browser;
 try{
  await server.listen();
  for(const path of Object.values(paths)){
    const rsp=await fetch(origin+path);
    assert.equal(rsp.status,200,path);
    assert.match(rsp.headers.get('content-type')??'',/(woff2?|font)/i);
    const data=Buffer.from(await rsp.arrayBuffer());
    assert.equal(data.toString('ascii',0,4),'wOF2','real WOFF2 binary, not HTML/placeholder');
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of (process.env.EF_FONT_EDGE_ONLY?[]:widths)){
  const live=await open(browser,'/',width,{label:'public'}),owner=await open(browser,'/admin/pages?mode=studio&studioRoute=route-home',1440,{label:'editor',owner:true});
  try{
   if(width===1280) await owner.page.getByLabel('Desktop width',{exact:true}).selectOption('1280');
   else await owner.page.getByTitle(width===375?'Mobile 375px':'Tablet 768px',{exact:true}).click();
   const native=owner.page.frameLocator(frames);
   await native.locator('main').waitFor();
   const expected=await typography(live.page);
   assertBaseline(expected,width);
   const expectedCards=await cardGeometry(live.page);
   assertCards(expectedCards,width);
   assert.deepEqual(await typography(native),expected,'working-native matches exact real public metrics');
   assert.deepEqual(await cardGeometry(native),expectedCards,'untouched Working Home card layout');
   const saved=await owner.page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
   let releaseStyles;
   if(width===375){
     const slowStyles=new Promise(resolve=>{releaseStyles=resolve;});
     await owner.ctx.route('**/fixture/mobile-compare-delayed.css',async route=>{
       if(route.request().frame().parentFrame()) await slowStyles;
       await route.fulfill({contentType:'text/css',body:':root{--ef-test-compare-styles-ready:yes}'});
     });
   }
   try{
     if(releaseStyles) await owner.page.evaluate(()=>new Promise((resolve,reject)=>{
       const link=document.createElement('link');
       link.rel='stylesheet'; link.href='/fixture/mobile-compare-delayed.css';
       link.onload=resolve; link.onerror=reject; document.head.append(link);
     }));
     await owner.page.getByRole('button',{name:'Compare',exact:true}).click();
     if(releaseStyles) for(const name of ['Baseline native Home page','Draft native Home page']){
       const frame=owner.page.locator('[aria-label="'+name+'"] iframe[data-preview-paint="waiting"]');
       await frame.waitFor({state:'attached'});
       assert.equal(await frame.evaluate(el=>getComputedStyle(el).visibility),'hidden',name+' waits for copied styles before paint');
     }
   }finally{releaseStyles?.();}
   for(const name of ['Baseline native Home page','Draft native Home page']){
     const pane=owner.page.locator('[aria-label="'+name+'"]').locator('iframe').contentFrame();
     assert.deepEqual(await typography(pane),expected,name+' loads the same font and uses the same measured viewport and geometry');
     assert.deepEqual(await cardGeometry(pane),expectedCards,name+' matches release-card geometry');
     assert.equal(await owner.page.locator('[aria-label="'+name+'"] iframe').getAttribute('data-preview-paint'),'ready',name+' did not use the timeout or stylesheet fallback');
     if(width===375){
       const styles='ef-preview-styles > style, ef-preview-styles > link[rel=stylesheet]';
       const count=await pane.locator(styles).count();
       assert.ok(count>0,'Compare frame has real mirrored styles');
       await pane.locator('main').evaluate((main,selector)=>{
         const doc=main.ownerDocument;
         doc.__efPreviewStyleStabilityWitness=[...doc.querySelectorAll(selector)];
       },styles);
       await owner.page.evaluate(()=>new Promise(resolve=>{
         const note=document.createElement('meta');
         note.setAttribute('name','ef-preview-style-stability-witness');
         document.head.append(note);
         requestAnimationFrame(()=>{note.remove();requestAnimationFrame(resolve);});
       }));
       const reused=await pane.locator('main').evaluate((main,selector)=>{
         const doc=main.ownerDocument, nodes=[...doc.querySelectorAll(selector)];
         const previous=doc.__efPreviewStyleStabilityWitness;
         delete doc.__efPreviewStyleStabilityWitness;
         return nodes.length===previous.length && nodes.every((node,i)=>node===previous[i]);
       },styles);
       assert.ok(reused,name+' keeps its stylesheet nodes across unrelated parent head changes');
       assert.deepEqual(await typography(pane),expected,name+' stays matched after parent metadata churn');
     }
   }
   await owner.page.setViewportSize({width,height:950});
   await owner.page.goto(origin+saved,{waitUntil:'domcontentloaded'});
   await native.locator('main').waitFor();
   assert.deepEqual(await typography(native),expected,'private saved snapshot matches public font and layout');
   assert.deepEqual(await cardGeometry(native),expectedCards,'standalone Saved card layout');
   if(width===375){
   // Prove this is not a superficial screenshot/family/column-count check:
   // only alter the column gap of a real rendered saved-preview carousel.
   const target=native.locator(carousel);
   await target.evaluate(el=>el.style.columnGap='0px');
   try{
     const drift=await cardGeometry(native);
     assert.equal(drift.width,expectedCards.width);
     assert.equal(drift.display,expectedCards.display);
     assert.deepEqual(drift.cards.map(card=>[card[0],card[3]]),expectedCards.cards.map(card=>[card[0],card[3]]));
     assert.equal(expectedCards.gap-drift.gap,16);
     assert.equal(expectedCards.cards[1][1]-drift.cards[1][1],16);
     assert.notDeepEqual(drift,expectedCards);
   }finally{await target.evaluate(el=>el.style.removeProperty('column-gap'));}
   assert.deepEqual(await cardGeometry(native),expectedCards,'restored negative-control preview');
   const broken=await open(browser,'/',width,{label:'missing face',dropSans:true});
   try{
     const missingFace=await typography(broken.page);
     assert.ok(missingFace.faces.filter(f=>f[0]==='Plus Jakarta Sans').every(f=>f[2]===0&&f[3]===true),'negative control must observe unavailable local fonts even though computed CSS still lists the family');
     assert.notDeepEqual(missingFace.widths.slice(0,3),expected.widths.slice(0,3),'browser font width detects silent system fallback');
     assert.ok(blockedFont.length>0,'test intercepted an actual local font load');
     assert.ok(missingFace.faces.filter(f=>f[0]==='JetBrains Mono').every(f=>f[2]===1&&f[3]===false),'negative control alters one face only');
     assert.equal(missingFace.family,expected.family,'same computed CSS string is not proof of font parity');
     console.log('Loaded widths:',expected.widths.join(', '),'negative widths:',missingFace.widths.join(', '));
   }finally{await broken.ctx.close();}
   }
   assert.deepEqual(mutation,[]);
   assert.deepEqual(externalFont,[]);
   assert.deepEqual(errors,[]);
   for(const label of ['public','editor'])for(const p of Object.values(paths))
     assert.ok(asset.some(e=>e[0]===label&&e[1]===p),label+' requested '+p);
   console.log('PASS local WOFF2, exact public/native/Compare/saved metrics at '+width+' CSS px; no external font traffic or writes.');
  }finally{await live.ctx.close();await owner.ctx.close();}
  }
  for(const width of (process.env.EF_FONT_EDGE_WIDTH?[Number(process.env.EF_FONT_EDGE_WIDTH)]:[320,767,768,769,2116])){
    const live=await open(browser,'/',width,{label:'edge public'});
    const saved=await open(browser,'/admin/pages?savedPreview=route-home',width,{label:'edge saved',owner:true});
    try{
      const expected=await typography(live.page);
      assertBaseline(expected,width);
   const expectedCards=await cardGeometry(live.page);
   assertCards(expectedCards,width);
      const savedFrame=saved.page.frameLocator(frames);
      const observed=await typography(savedFrame);
      assert.deepEqual(observed,expected,'fluid Saved width matches true public at '+width);
      assert.deepEqual(await cardGeometry(savedFrame),expectedCards,'fluid saved card geometry at '+width);
      console.log('PASS exact public and fluid standalone Saved font/layout at '+width+' CSS px.');
    }finally{await live.ctx.close();await saved.ctx.close();}
  }
  assert.deepEqual(mutation,[]);
  assert.deepEqual(externalFont,[]);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

async function createDevServer(){
 const {createServer}=await import('vite');
 return createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-browser-font-witness',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
}
function createBuiltServer(){
 const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
 const root=path.resolve(__dirname,'../../dist/client');
 assert.ok(fs.existsSync(path.join(root,'index.html')),'Run the build before the compiled witness.');
 const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,origin);
  let file=path.resolve(root,'.'+url.pathname);
  if(file!==root&&!file.startsWith(root+path.sep))return res.writeHead(400).end();
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){
   if(path.extname(url.pathname))return res.writeHead(404).end();
   file=path.join(root,'index.html');
  }
  res.setHeader('Content-Type',types[path.extname(file)]??'application/octet-stream');
  if(req.method==='HEAD')return res.end();
  fs.createReadStream(file).pipe(res);
 });
 return {listen:()=>new Promise((resolve,reject)=>{
  server.once('error',reject);server.listen(port,'127.0.0.1',resolve);
 }),httpServer:server,close:()=>new Promise(resolve=>server.close(resolve))};
}
async function cardGeometry(scope){
 const track=scope.locator(carousel);
 await track.locator(':scope > div').nth(2).waitFor();
 const read=()=>track.evaluate(el=>{
   const d=el.ownerDocument,w=d.defaultView,css=w.getComputedStyle(el),bounds=el.getBoundingClientRect();
   const px=number=>Math.round(number*1000)/1000;
   return {width:w.innerWidth,display:css.display,gap:parseFloat(css.columnGap),
    overflow:el.scrollWidth-el.clientWidth,
    arrows:Boolean(d.querySelector('button[aria-label="Scroll right"]')?.getClientRects().length),
    cards:[...el.children].map(child=>{
      const b=child.getBoundingClientRect();
      const title=child.querySelector('[data-preview-region="vehicle-title"] > :first-child');
      const textBounds=title.getBoundingClientRect(), textStyle=w.getComputedStyle(title);
      return [title.textContent.trim(),px(b.x-bounds.x),px(b.y-bounds.y),px(b.width),
        [px(textBounds.x-b.x),px(textBounds.y-b.y),px(textBounds.width),px(textBounds.height),textStyle.fontFamily,textStyle.fontWeight]];
    })};
 });
 let previous='',stable=0;
 for(let i=0;i<24;i++){
   const info=await read(), signature=JSON.stringify(info);
   stable=previous===signature?stable+1:0;
   if(stable===3)return info;
   previous=signature;
   await new Promise(resolve=>setTimeout(resolve,60));
 }
 throw new Error('Carousel geometry never settled');
}
function assertCards(info,width){
 const mobile=width<768;
 assert.equal(info.width,width);
 assert.equal(info.display,mobile?'flex':'grid');
 assert.equal(info.gap,mobile?16:24);
 assert.equal(info.arrows,mobile);
 assert.equal(info.overflow>0,mobile);
 assert.deepEqual(info.cards.map(card=>card[0]),cards.map(card=>card.name));
 assert.ok(info.cards.every((card,i)=>card[2]===0&&card[3]>0&&(!i||
   Math.abs(card[1]-info.cards[i-1][1]-info.cards[i-1][3]-info.gap)<0.1)),JSON.stringify(info));
 if(mobile)assert.ok(Math.abs(info.cards[0][3]-Math.min(340,width*.82))<0.1);
}
function assertBaseline(info,width){
 assert.equal(info.width,width);
 assert.match(info.family,/Plus Jakarta Sans/);
 assert.equal(info.remoteLinks,0);
 assert.equal(info.overflow,false);
 assert.equal(info.faces.length,5);
 assert.ok(info.faces.every(f=>f[2]===1&&!f[3]),JSON.stringify(info.faces));
 assert.ok(info.widths[0]!==info.widths[2],'font fixture observes variable normal weights');
}
async function typography(scope){
 await scope.locator(carousel).locator(':scope > div').nth(2).waitFor();
 const main=scope.locator('main');
 await main.waitFor();
 const measure=()=>main.evaluate(async (m,text)=>{
  const d=m.ownerDocument,w=d.defaultView,faceSpecs=[['Plus Jakarta Sans',400],['Plus Jakarta Sans',600],['Plus Jakarta Sans',800],['JetBrains Mono',400],['JetBrains Mono',600]];
  await d.fonts.ready;
  const faces=await Promise.all(faceSpecs.map(async ([family,weight])=>{
    const css=weight+' 32px "'+family+'"';
    try{return [family,weight,(await d.fonts.load(css,text)).filter(f=>f.status==='loaded'&&f.family.replace(/["']/g,'')===family).length,false];}
    catch{return [family,weight,0,true];}
  }));
  await d.fonts.ready;
  const cvs=d.createElement('canvas'),ctx=cvs.getContext('2d');
  const widths=faceSpecs.map(([family,weight])=>{ctx.font=weight+' 32px "'+family+'", '+(family.includes('Mono')?'monospace':'sans-serif');return Math.round(ctx.measureText(text).width*1000)/1000;});
  const bounds=n=>{const r=n.getBoundingClientRect();return [r.x,r.y+w.scrollY,r.width,r.height].map(Math.round);};
  return {
   width:w.innerWidth,family:w.getComputedStyle(m).fontFamily,faces,widths,
   headings:[...m.querySelectorAll('h1,h2,h3')].filter(n=>n.getClientRects().length&&!n.closest('[data-preview-region="vehicle-title"]')).map(n=>[n.tagName,n.innerText,bounds(n)]),
   remoteLinks:[...d.head.querySelectorAll('link[href]')].filter(l=>/fonts\.(?:googleapis\.com|gstatic\.com)/.test(l.href)).length,
   overflow:d.documentElement.scrollWidth>w.innerWidth,
  };
 },sample);
 // Frame sandbox disables its timers. Poll the actual CSS geometry from
 // the harness without enabling app scripts or accepting settled drift.
 let previous='',stable=0;
 const deadline=Date.now()+3000;
 do{
   const value=await measure(),next=JSON.stringify(value);
   stable=next===previous?stable+1:0;previous=next;
   if(stable>=3)return value;
   await new Promise(r=>setTimeout(r,60));
 }while(Date.now()<deadline);
 throw new Error('Preview typography never settled.');
}
async function open(browser,path,viewport,opt){
 const ctx=await browser.newContext({viewport:{width:viewport,height:950},reducedMotion:'reduce',serviceWorkers:'block'});
 if(opt.owner)await ctx.addCookies([{name:'ef-r01-owner',value:'fixture',url:origin}]);
 await ctx.route('**/*',async r=>{
  const q=r.request(),u=new URL(q.url()),p=u.pathname;
  if(!['GET','HEAD'].includes(q.method())){mutation.push(q.method()+' '+p);return r.abort();}
  if(u.origin!==origin){
   if(q.resourceType()==='font'||/fonts\.(?:googleapis\.com|gstatic\.com)/.test(u.host))externalFont.push(q.url());
   return r.abort();
  }
  if(p.startsWith('/assets/fonts/')){
    asset.push([opt.label,p]);if(opt.dropSans&&p===paths.sans){blockedFont.push(p);return r.abort();}
  }
  if(p==='/api/session'){
    const request=await q.allHeaders();
    return r.fulfill({json:request.cookie?.includes('ef-r01-owner=fixture')?
      {authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Local editor'}}:{authenticated:false,user:null}});
  }
  if(p==='/api/admin/pages-editor')return r.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
  if(p==='/api/public/presentation')return r.fulfill({json:{...bundle,source:'published',publicOrigin:origin}});
  if(p==='/api/public/home-listings'||p==='/api/public/listings')return r.fulfill({json:{listings:cards}});
  if(p.startsWith('/api/'))return r.fulfill({json:{listings:[]}});
  return r.continue();
 });
 const page=await ctx.newPage();await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z'));
 page.setDefaultTimeout(14000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+path,{waitUntil:'domcontentloaded'});
 return {ctx,page};
}
