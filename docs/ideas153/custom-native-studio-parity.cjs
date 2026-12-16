// Offline witness for custom-pages public/native/editor/Compare/saved parity.
const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_CORE||'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {readFileSync}=require('node:fs');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const {projectPublicSite, publicSiteView}=require('../../src/publicSitePublication.ts');
const origin='http://127.0.0.1:'+Number(process.env.EF_WITNESS_PORT||53963);
const port=Number(new URL(origin).port);
const live=createDefaultPresentationConfig();
const start='Custom stable intro'; const liveCopy='Published second paragraph.'; const draftCopy='Saved draft second paragraph.';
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
const containersOnly=process.env.EF_CUSTOM_CONTAINERS==='1';
const catalogOnly=process.env.EF_CUSTOM_CATALOG==='1';
if(containersOnly){
 const add=(id,parentId,style={},extra={})=>{
   publicDoc.nodes[id]={id,name:id,kind:'stack',parentId,slotName:parentId?'default':'root',
     order:Object.keys(publicDoc.nodes).length,disposition:'authored',props:{},originTag:'authored',styles:style,...extra};
   if(!parentId)publicDoc.rootNodeIds.push(id);
 };
 const container=maxInlineSize=>({maxInlineSize,containerType:'inline-size',containerName:'fixture-density'});
 const text=(id,parentId)=>add(id,parentId,{color:'#101010'},{
   kind:'text',props:{text:id},
   responsiveStyles:{desktop:{color:'#112233'},tablet:{color:'#445566'}},
   containerRules:[{id:'fixture-min',containerName:'fixture-density',minWidthPx:480,styles:{color:'#118844'}}],
   interactionStyles:{reducedMotion:{color:'#553399'}},
 });
 add('query-outer',null,container('720px'));
 add('query-inner','query-outer',container('479px'));
 add('query-intermediate','query-inner',{containerType:'inline-size',containerName:'other-density'});
 text('query-target','query-intermediate');
 text('query-wide','query-outer');
 text('query-missing',null);
}
const draft=structuredClone(live);
const draftText=Object.values(draft.graph.documents['doc-custom-fixture-public'].nodes).find(n=>Object.values(n.props).some(v=>typeof v==='string'&&v.includes(liveCopy)));
assert.ok(draftText,'migrated text field found to form private draft');
for(const k in draftText.props)if(typeof draftText.props[k]==='string')draftText.props[k]=draftText.props[k].replace(liveCopy,draftCopy);
const editorOnlyNodes=[
 {id:'fixture-editor-only-synthetic',text:'Studio synthetic content must never reach Visitor.',originTag:'synthetic_fixture'},
 {id:'fixture-editor-only-member',text:'Studio protected content must never reach Visitor.',originTag:'authored',visibleAudiences:['member']},
 {id:'fixture-editor-only-action',text:'Studio unsupported content must never reach Visitor.',originTag:'authored',action:{actionId:'send_test_alert',label:'Editor only',minimumAudience:'anonymous'}},
];
const draftDoc=draft.graph.documents['doc-custom-fixture-public'];
for(const {id,text,...other} of editorOnlyNodes){
 draftDoc.nodes[id]={id,kind:'text',name:id,parentId:null,slotName:'root',order:draftDoc.rootNodeIds.length,
  disposition:'visible',props:{text},...other};
 draftDoc.rootNodeIds.push(id);
}
const projectedDraft=publicSiteView(projectPublicSite(draft));
for(const {id} of editorOnlyNodes)assert.equal(projectedDraft.graph.documents[draftDoc.id].nodes[id],undefined);
assert.ok(projectedDraft.graph.documents[draftDoc.id].nodes[draftText.id]);
const snapshot={...publicSiteView(projectPublicSite(live)),source:'published',publicOrigin:origin};
assert.equal(snapshot.pages.site.customPages.some(page=>page.slug==='fixture-member'||page.slug==='fixture-hidden'),false,'public API must omit protected/disabled legacy fallback payloads');
const cssRoot='iframe[title="Native custom page preview"]';
const missing='This page could not be found';
const date=new Date('2026-12-16T03:00:00Z');
const faults=[],writes=[],offOrigin=[];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-custom-native-studio',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of ((containersOnly||catalogOnly||process.env.EF_CUSTOM_LEGACY_ONLY)?[]:process.env.EF_CUSTOM_WIDTH?[Number(process.env.EF_CUSTOM_WIDTH)]:[375,1280])){
   const guest=await fixture(browser,false,width),operator=await fixture(browser,true,1440);
   try{
    await go(guest.page,'/pages/fixture-public');
    await guest.page.getByText(vehicle,{exact:true}).first().waitFor();
    const baseline=await signature(guest.page);
    assert.equal(await guest.page.getByText(draftCopy,{exact:true}).count(),0);
    assert.equal(await guest.page.getByRole('link',{name:'Read the fixture',exact:true}).getAttribute('href'),'/about');
    assert.equal(await guest.page.getByText(/$987\.65/).count(),0);
    await go(operator.page,'/admin/pages?mode=studio&studioRoute=route-custom-fixture-public');
    await viewport(operator.page,width);
    const preview=operator.page.frameLocator(cssRoot);
    await preview.getByText(vehicle,{exact:true}).first().waitFor();
    assert.equal(await preview.getByText(/Studio (synthetic|protected|unsupported) content must never reach Visitor/).count(),0);
    for(const {id} of editorOnlyNodes)assert.equal(await operator.page.locator('[data-tree-node-id="'+id+'"]').count(),1);
    const edited=await signature(preview);
    const projected={...edited,copy:edited.copy.replace(draftCopy,liveCopy)};
    assert.deepEqual(projected,baseline,'custom native frame and true public route apart from private copy');
    assert.equal(await preview.getByText(liveCopy,{exact:true}).count(),0);
    await preview.locator('[data-ef-node="'+draftText.id+'"]').first().click();
    await operator.page.locator('[data-tree-node-id="'+draftText.id+'"][aria-selected="true"]').waitFor();
    assert.equal(await preview.getByText(/\$987\.65/).count(),0);
    const saved=operator.page.getByRole('link',{name:'Open saved draft preview in a new tab'});
    assert.equal(await saved.getAttribute('href'),'/admin/pages?savedPreview=route-custom-fixture-public');
    await operator.page.getByRole('button',{name:'Compare',exact:true}).click();
    const pair=operator.page.locator(cssRoot);
    await pair.nth(1).waitFor();
    const first=pair.nth(0).contentFrame(),last=pair.nth(1).contentFrame();
    await first.getByText(liveCopy,{exact:true}).waitFor();await last.getByText(draftCopy,{exact:true}).waitFor();
    assert.deepEqual(await signature(first),baseline,'published comparison uses native shared route');
    assert.equal(await last.getByText(/Studio (synthetic|protected|unsupported) content must never reach Visitor/).count(),0);
    assert.deepEqual(await signature(last),edited,'draft comparison retains bound public data and draft text');
    await go(operator.page,await saved.getAttribute('href'));
    await preview.getByText(draftCopy,{exact:true}).waitFor();
    assert.equal(await operator.page.locator(cssRoot).count(),1);
    assert.equal(await preview.locator('iframe').count(),0);
    assert.equal(await preview.getByText(/Studio (synthetic|protected|unsupported) content must never reach Visitor/).count(),0);
    assert.equal(await preview.getByText(vehicle,{exact:true}).first().isVisible(),true);
    await operator.page.getByRole('link',{name:'Back to Studio',exact:true}).click();
    await preview.getByText(draftCopy,{exact:true}).waitFor();
    assert.equal(new URL(operator.page.url()).searchParams.get('studioRoute'),'route-custom-fixture-public');
    await guest.page.getByRole('link',{name:'Read the fixture',exact:true}).click();
    await guest.page.waitForURL(u=>u.pathname==='/about');
    for(const name of ['fixture-member','fixture-hidden']){
      await go(guest.page,'/pages/'+name);
      await guest.page.getByRole('heading',{name:missing,exact:true}).waitFor();
      assert.equal(await guest.page.getByText('Fixture '+name,{exact:true}).count(),0);
      await go(operator.page,'/admin/pages?savedPreview=route-custom-'+name);
      await operator.page.getByText('No saved preview is available for this page.',{exact:true}).waitFor();
      assert.equal(await operator.page.locator(cssRoot).count(),0);
    }
    await go(guest.page,'/pages/fixture-minimal');
    await guest.page.getByRole('heading',{name:'Fixture fixture-minimal',exact:true}).waitFor();
    assert.equal(await guest.page.locator('footer').count(),0);
    await go(operator.page,'/admin/pages?mode=studio&studioRoute=route-custom-fixture-minimal');
    await viewport(operator.page,width);
    await preview.getByRole('heading',{name:'Fixture fixture-minimal',exact:true}).waitFor();
    assert.deepEqual(await signature(preview),await signature(guest.page),'same minimal chrome without fabricated footer');
    console.log(width,'Custom parity: true public and native canvas, shared & minimal chrome, real bound release, private copy, Compare, saved/Back, disabled and member guards.');
   }finally{await guest.ctx.close();await operator.ctx.close();}
  }
  if(catalogOnly)await catalogRuntime(browser); else if(containersOnly)await containerRuntime(browser); else await legacyRuntime(browser);
  assert.deepEqual(writes,[]);
  assert.deepEqual(offOrigin,[]);
  assert.deepEqual(faults,[]);
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function viewport(page,width){
 if(width===375)await page.getByTitle('Mobile 375px',{exact:true}).click();
 else await page.getByLabel('Desktop width',{exact:true}).selectOption('1280');
}
async function go(page,path){await page.goto(origin+path,{waitUntil:'domcontentloaded'});}
async function signature(scope){
 return scope.locator('main').evaluate(m=>{
  const rect=n=>{const b=n.getBoundingClientRect();return [b.x,b.y+scrollY,b.width,b.height].map(Math.round);};
  return {copy:m.innerText,heading:[...m.querySelectorAll('h1,h2,h3,h4')].map(n=>[n.tagName,n.innerText,getComputedStyle(n).fontSize,rect(n)]),
   footer:document.querySelector('footer')?.innerText,header:document.querySelector('header')?.innerText,overflow:document.documentElement.scrollWidth>innerWidth};
 });
}
async function containerRuntime(browser){
  const guest=await fixture(browser,false,1280),operator=await fixture(browser,true,1440);
  const green='rgb(17, 136, 68)',desktop='rgb(17, 34, 51)',mobile='rgb(16, 16, 16)',motion='rgb(85, 51, 153)';
  const q=(scope,id)=>scope.locator('[data-ef-node="'+id+'"]').first();
  async function expectColor(scope,id,color){
    const el=q(scope,id);
    await el.waitFor();
    for(let i=0;i<35;i++){
      if(await el.evaluate(e=>e.ownerDocument.defaultView.getComputedStyle(e).color)===color)return;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    assert.equal(await el.evaluate(e=>e.ownerDocument.defaultView.getComputedStyle(e).color),color,id);
  }
  async function thresholds(scope){
    const inner=q(scope,'query-inner');
    await expectColor(scope,'query-target',desktop);
    await expectColor(scope,'query-wide',green);
    await expectColor(scope,'query-missing',desktop);
    try{
      // Change only the nearest named ancestor, not the viewport or Fit scale.
      for(const [width,color] of [[480,green],[481,green],[479.5,desktop],[480,green],[479,desktop]]){
        await inner.evaluate((n,v)=>n.style.maxInlineSize=v+'px',width);
        await expectColor(scope,'query-target',color);
        assert.equal(await inner.evaluate(n=>parseFloat(n.ownerDocument.defaultView.getComputedStyle(n).width)),width);
        await expectColor(scope,'query-wide',green);
      }
    }finally{await inner.evaluate(n=>n.style.maxInlineSize='479px');}
    await expectColor(scope,'query-target',desktop);
  }
  try {
    await go(guest.page,'/pages/fixture-public');
    await thresholds(guest.page);
    await guest.page.emulateMedia({reducedMotion:'reduce'});
    await expectColor(guest.page,'query-wide',motion);
    await guest.page.emulateMedia({reducedMotion:'no-preference'});
    await expectColor(guest.page,'query-wide',green);
    await go(operator.page,'/admin/pages?mode=studio&studioRoute=route-custom-fixture-public');
    await viewport(operator.page,1280);
    const locator=operator.page.locator(cssRoot),preview=operator.page.frameLocator(cssRoot);
    await operator.page.getByLabel('Preview scale',{exact:true}).selectOption('fit');
    await operator.page.waitForFunction(sel=>{
      const f=document.querySelector(sel);return f?.contentWindow?.innerWidth===1280&&f.getBoundingClientRect().width<1200;
    },cssRoot);
    await thresholds(preview);
    await operator.page.getByLabel('Preview scale',{exact:true}).selectOption('actual');
    await operator.page.waitForFunction(sel=>{
      const f=document.querySelector(sel);return f?.contentWindow?.innerWidth===1280&&f.getBoundingClientRect().width===1280;
    },cssRoot);
    assert.equal(await locator.count(),1);
    await thresholds(preview);
    const forcedMotion=operator.page.getByLabel('Reduce motion in preview');
    await forcedMotion.check();
    await expectColor(preview,'query-wide',motion);
    await forcedMotion.uncheck();
    await expectColor(preview,'query-wide',green);
    await operator.page.emulateMedia({reducedMotion:'reduce'});
    await expectColor(preview,'query-wide',motion);
    await operator.page.emulateMedia({reducedMotion:'no-preference'});
    await expectColor(preview,'query-wide',green);
    await operator.page.getByTitle('Tablet 768px',{exact:true}).click();
    await expectColor(preview,'query-missing','rgb(68, 85, 102)');
    assert.equal(await operator.page.evaluate(()=>innerWidth),1440,'outer viewport never switched to tablet');
    await viewport(operator.page,375);
    await expectColor(preview,'query-target',mobile);
    await expectColor(preview,'query-wide',mobile);
    await expectColor(preview,'query-missing',mobile);
    console.log('PASS real nearest named width at 479/479.5/480/481, sibling and no-match handling, reduced motion, real CSS viewport, and unchanged Fit/Actual query thresholds.');
  }finally{await guest.ctx.close();await operator.ctx.close();}
}
async function catalogRuntime(browser){
 const operator=await fixture(browser,true,1440,undefined,true);
 const page=operator.page;
 const route='/admin/pages?mode=studio&studioRoute=';
 const picker=page.getByLabel('Element to insert',{exact:true});
 const opening=()=>picker.click();
 const justDivider=()=>page.getByRole('option',{name:/Divider/});
 const runtime={bundle:structuredClone(draft),activeBundle:live,snapshot,canonicalReads:[],latest:record,heartbeat:{}};
 let guest, saved;
 const desc=()=>picker.evaluate(el=>(el.getAttribute('aria-describedby')??'').split(/\s+/)
   .map(id=>el.ownerDocument.getElementById(id)?.textContent||'').join(' '));
 try{
   await go(page,route+'route-home');
   await picker.waitFor();
   assert.match(await desc(),/draft.only|native.*not/i);
   await opening();assert.equal(await justDivider().count(),0);
   await page.keyboard.press('Escape');
   await go(page,route+'route-custom-fixture-public');
   const frame=page.frameLocator(cssRoot);
   await frame.getByText(draftCopy,{exact:true}).waitFor();
   assert.match(await desc(),/custom|publish/i);
   const before=await frame.locator('hr[data-ef-node]').count();
   await opening();await justDivider().click();
   await page.getByRole('button',{name:'Add',exact:true}).click();
   const divider=frame.locator('hr[data-ef-node^="node-divider-"]');
   await divider.waitFor();
   assert.equal(await frame.locator('hr[data-ef-node]').count(),before+1);
   assert.equal(await frame.getByText(draftCopy,{exact:true}).count(),1);
   const graph=await page.evaluate(()=>JSON.parse(localStorage.getItem('ef-studio-recovery-v3:123456789012345678')).graph);
   const id=await divider.getAttribute('data-ef-node');
   assert.equal(graph.documents['doc-custom-fixture-public'].nodes[id].kind,'divider');
   await page.getByRole('button',{name:'Copy',exact:true}).focus();
   await page.keyboard.press('Enter');
   const pasteAfter=page.getByRole('button',{name:'Paste after selected element'});
   await pasteAfter.tap();
   const copy=frame.locator('hr[data-ef-node^="paste-"]');
   await copy.waitFor();
   assert.equal(await copy.evaluate(el=>el.previousElementSibling?.getAttribute('data-ef-node')),id);
   await page.getByRole('button',{name:/^Undo:.*Paste/i}).click();
   await copy.waitFor({state:'detached'});
   await page.getByRole('button',{name:/^Undo:.*Divider/i}).click();
   await divider.waitFor({state:'detached'});
   for(const id of ['route-custom-fixture-member','route-custom-fixture-hidden']){
     await go(page,route+id);
     await picker.waitFor();
     assert.match(await desc(),/disabled or restricted/);
     await opening(); assert.equal(await justDivider().count(),0);
     await page.keyboard.press('Escape');
   }
   runtime.bundle={...runtime.bundle,graph};
   saved=await fixture(browser,true,1440,runtime);
   await go(saved.page,'/admin/pages?savedPreview=route-custom-fixture-public');
   await saved.page.frameLocator(cssRoot).locator('hr[data-ef-node="'+id+'"]').waitFor();
   guest=await fixture(browser,false,375,runtime);
   await go(guest.page,'/pages/fixture-public');
   await guest.page.getByText(liveCopy,{exact:true}).waitFor();
   assert.equal(await guest.page.locator('hr[data-ef-node="'+id+'"]').count(),0);
   const approvedCopy=await guest.page.locator('#public-content').innerText();
   runtime.snapshot={...publicSiteView(projectPublicSite(runtime.bundle)),source:'published',publicOrigin:origin};
   await go(guest.page,'/pages/fixture-public');
   await guest.page.locator('hr[data-ef-node="'+id+'"]').waitFor();
   // The inherited source still owns editorial copy. This operation only adds a separator.
   assert.equal(await guest.page.locator('#public-content').innerText(),approvedCopy);
   console.log('PASS route-aware catalog, native Home restriction, actual custom Divider insertion/Undo, private Saved and only projected-public rendering.');
 }finally{await guest?.ctx.close();await saved?.ctx.close();await operator.ctx.close();}
}
async function legacyRuntime(browser){
 const width=375;
 const old=createDefaultPresentationConfig();
 const moduleSection={...section,id:'legacy-latest',title:'Actual latest public drops',body:'The module says {{total_count}} tracked.',kind:'latest_drops',buttonLabel:'',buttonUrl:''};
 const counts={...moduleSection,id:'legacy-stats',title:'Archive counts from heartbeat',body:'',kind:'statistics'};
 old.pages.site.customPages=[variant('fixture-legacy',{sections:[moduleSection,counts]})];
 const latest={...record,id:'8532461',name:'Legacy canonical home feed record'};
 const heartbeat={totalCount:42,availableCount:5,soldOutCount:37,monitorHealth:{state:'verification_successful',label:'Verified'},catalogVersion:12};
 const runtime={bundle:old,activeBundle:old,snapshot:{...publicSiteView(projectPublicSite(old)),source:'published',publicOrigin:origin},latest,heartbeat,canonicalReads:[]};
 assert.equal(runtime.snapshot.graph,undefined,'legacy public response intentionally does not contain a graph');
 const g=await fixture(browser,false,width,runtime),o=await fixture(browser,true,1440,runtime);
 try{
   await go(g.page,'/pages/fixture-legacy');
   await g.page.getByText(latest.name,{exact:true}).waitFor();
   await g.page.locator('dd').getByText('42',{exact:true}).waitFor();
   assert.equal(await g.page.getByRole('link',{name:new RegExp(latest.name)}).getAttribute('href'),'/history/'+latest.id);
   const baseline=await signature(g.page);
   await go(o.page,'/admin/pages?mode=studio&studioRoute=route-custom-fixture-legacy');
   await viewport(o.page,width);
   const native=o.page.frameLocator(cssRoot);
   await native.getByText(latest.name,{exact:true}).waitFor();
   await native.locator('dd').getByText('42',{exact:true}).waitFor();
   assert.deepEqual(await signature(native),baseline,'legacy native draft uses exact public module copy/geometry and real passive data');
   const saved=o.page.getByRole('link',{name:'Open saved draft preview in a new tab'});
   const savedHref=await saved.getAttribute('href');
   assert.equal(savedHref,'/admin/pages?savedPreview=route-custom-fixture-legacy');
   await o.page.getByRole('button',{name:'Compare',exact:true}).click();
   const pair=o.page.locator(cssRoot);
   await pair.nth(1).waitFor();
   for(const i of [0,1]){
     const frame=pair.nth(i).contentFrame();
     await frame.getByText(latest.name,{exact:true}).waitFor();
     await frame.locator('dd').getByText('42',{exact:true}).waitFor();
     assert.deepEqual(await signature(frame),baseline,'legacy Compare is same shared page with passive public values');
   }
   const original=o.page.getByLabel('Original custom page layout',{exact:true});
   await original.check();
   const baselineFrame=pair.nth(0).contentFrame();
   await baselineFrame.getByText(latest.name,{exact:true}).waitFor();
   await baselineFrame.locator('dd').getByText('42',{exact:true}).waitFor();
   assert.deepEqual(await signature(baselineFrame),baseline,'optional Original Compare includes exact passive module values and native shell');
   await original.uncheck();
   await o.page.setViewportSize({width,height:930});
   await go(o.page,savedHref);
   await native.getByText(latest.name,{exact:true}).waitFor();
   await native.locator('dd').getByText('37',{exact:true}).waitFor();
   assert.deepEqual(await signature(native),baseline,'private saved legacy modules consume same read-only canonical data');
   for(const viewer of ['visitor','operator']){
     assert.ok(runtime.canonicalReads.includes(viewer+':/api/public/home-listings'));
     assert.ok(runtime.canonicalReads.includes(viewer+':/api/public/heartbeat'));
   }
   console.log('Legacy custom parity: graphless latest drops and heartbeat stats match direct, visual Studio, Compare and private saved; no non-public runtime endpoints.');
 }finally{await g.ctx.close();await o.ctx.close();}
}

async function fixture(browser,owner,width,runtime,hasTouch=false){
 const ctx=await browser.newContext({viewport:{width,height:930},serviceWorkers:'block',hasTouch});
 if(owner)await ctx.addCookies([{name:'local-operator',value:'fixture',url:origin}]);
 await ctx.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname;
  if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+p);return r.abort();}
  if(u.origin==='https://fonts.googleapis.com'&&p==='/css2')return r.fulfill({contentType:'text/css',body:''});
  if(u.origin!==origin){offOrigin.push([u.origin,p]);return r.abort();}
  if(p==='/api/session'){
   const h=await req.allHeaders();return r.fulfill({json:h.cookie?.includes('local-operator=fixture')?
    {authenticated:true,user:{id:'123456789012345678',isAdmin:true,username:'Private Editor'}}:{authenticated:false,user:null}});
  }
  if(runtime&&/^(?:\/api\/history(?:\/|$)|\/api\/listing-prices|\/api\/admin\/(?!pages-editor$))/.test(p)){
   faults.push('unexpected protected endpoint: '+p);return r.abort();
  }
  if(p==='/api/admin/pages-editor'&&!owner){faults.push('guest requested editor data');return r.abort();}
  if(p==='/api/admin/pages-editor')return r.fulfill({json:{bundle:runtime?.bundle??draft,activeBundle:runtime?.activeBundle??live,publication:{revision:5,active:{publishedAt:1796000000000},hasDraft:true,history:[],changes:[],changedPages:['Fixture']}}});
  if(p==='/api/public/presentation')return r.fulfill({json:runtime?.snapshot??snapshot});
  if(p==='/api/public/listings')return r.fulfill({json:{listings:[record]}});
  if(runtime&&['/api/public/home-listings','/api/public/heartbeat'].includes(p)){
   runtime.canonicalReads.push((owner?'operator':'visitor')+':'+p);
   return r.fulfill({json:p.endsWith('heartbeat')?runtime.heartbeat:{listings:[runtime.latest]}});
  }
  if(p==='/api/public/home-listings')return r.fulfill({json:{listings:[]}});
  if(p.startsWith('/api/'))return r.fulfill({json:{}});
  return r.continue();
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(14000);
 page.on('pageerror',e=>faults.push(e.message));
 await page.clock.setFixedTime(date);
 return {page,ctx};
}
