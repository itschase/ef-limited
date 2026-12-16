const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const { createDefaultPresentationConfig }=require('../../src/shared/presentation.ts');
const bundle=createDefaultPresentationConfig();
const port=Number(process.env.EF_WITNESS_PORT||53935), origin='http://127.0.0.1:'+port;
const freeze=new Date('2026-12-16T03:00:00Z');
const base={version:'9.19.2',published:true,title:'Responsive history updates',summary:'First line.\nSecond line.',date:'2026-12-14',highlights:['A lead note.'],additions:['One added'],improvements:['One improved'],fixes:['One corrected','Another corrected']};
const entries=[base,{...base,version:'9.19.1',title:'Fix earlier release cards',highlights:[],improvements:[]}];
const known=new Set(['/api/public/presentation','/api/public/gallery-artwork','/api/public/home-listings','/api/public/listings','/api/public/heartbeat','/api/preferences','/api/user/preferences']);
const roleSession=(kind)=>kind==='guest'?{authenticated:false,user:null}:{authenticated:true,user:{id:kind==='owner'?'123456789012345678':'223456789012345678',username:'Local '+kind,isAdmin:kind==='owner'}};
const cardSignature=(scope)=>scope.locator('main [data-slot="card"]').evaluateAll(nodes=>nodes.map(n=>({copy:n.innerText,groups:[...n.querySelectorAll('h3')].map(x=>x.innerText),dates:[...n.querySelectorAll('time')].map(x=>[x.dateTime,x.innerText]),box:[n.clientWidth,n.clientHeight,Math.round(n.getBoundingClientRect().top+scrollY)]})));
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-changelog-witness',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 await server.listen();
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const reads=[], blocked=[], unknown=[], errors=[];
 try {
  async function make(kind,width){
   let state='ready',lag=null;
   const ctx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block',timezoneId:'UTC'});
   await ctx.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),p=u.pathname;
    // Stub the known global font stylesheet without real external traffic.
    if(u.origin==='https://fonts.googleapis.com'&&p==='/css2'&&req.method()==='GET')return r.fulfill({contentType:'text/css',body:''});
    if(u.origin!==origin||!['GET','HEAD'].includes(req.method())){blocked.push(req.method()+' '+p);return r.abort();}
    if(p==='/api/session')return r.fulfill({json:roleSession(kind)});
    if(p==='/api/public/presentation')return r.fulfill({json:{...bundle,source:'published'}});
    if(p==='/api/admin/pages-editor'&&kind!=='owner')return r.fulfill({status:401,json:{error:'Sign-in required'}});
    if(p==='/api/admin/pages-editor')return r.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changedPages:[],changes:[]}}});
    if(p==='/api/changelog'){
      reads.push(kind);
      assert.notEqual(kind,'guest');
      if(lag)await lag;
      if(state==='error')return r.fulfill({status:503,json:{error:'A temporary fixture failure'}});
      return r.fulfill({json:{entries:state==='empty'?[]:entries}});
    }
    if(known.has(p))return r.fulfill({json:{}});
    if(p.startsWith('/api/')){unknown.push(p);return r.fulfill({status:401,json:{error:'Unexpected fixture endpoint'}});}
    return r.continue();
   });
   const page=await ctx.newPage();page.setDefaultTimeout(16000);await page.clock.setFixedTime(freeze);page.on('pageerror',e=>errors.push(e.message));
   return {ctx,page,set:s=>state=s,hold:()=>{let release;lag=new Promise(r=>release=r);return ()=>{lag=null;release();};}};
  }
  for(const width of (process.env.EF_CHANGELOG_WIDTH?[Number(process.env.EF_CHANGELOG_WIDTH)]:[1440,375])){
   const guest=await make('guest',width);
   const readsBefore=reads.length;
   await guest.page.goto(origin+'/changelog');
   await guest.page.getByRole('heading',{name:'Sign In to Continue'}).waitFor();
   assert.equal(reads.length,readsBefore);
   const native=await make('member',width);
   await native.page.goto(origin+'/changelog');
   await native.page.getByText(base.title,{exact:true}).waitFor();
   const direct=await cardSignature(native.page);assert.equal(direct.length,2);
   const editor=await make('owner',1440);
   await editor.page.goto(origin+'/admin/pages?mode=studio');
   const page=editor.page;
   await page.getByLabel('Route and document').click();
   await page.getByRole('option',{name:/^\/changelog/}).click();
   if(width===375)await page.getByTitle('Mobile 375px',{exact:true}).click();
   const frame=page.frameLocator('iframe[title="Native Changelog page preview"]');
   const beforeGuest=reads.length;
   await frame.getByRole('heading',{name:'Sign In to Continue'}).waitFor();
   assert.equal(reads.length,beforeGuest,'guest simulation does not request protected release notes');
   const scenario=page.getByRole('group',{name:'Preview scenarios'});
   if(!(await scenario.isVisible()))await page.locator('summary').filter({hasText:/^Preview scenarios$/}).click();
   const release=editor.hold();
   await scenario.getByRole('button',{name:'Signed-in member',exact:true}).click();
   const loading=frame.getByRole('button',{name:/^Refreshing[.…]$/});
   try {await loading.waitFor({timeout:8000});assert.equal(await loading.isDisabled(),true);} catch(e){console.error('frame state',await frame.locator('body').innerText(),reads,unknown,errors);throw e;} finally {release();}

   await frame.getByText(base.title,{exact:true}).waitFor();
   const liveWorkspace=native.page.locator(".workspace-shell[data-density]");
   const studioWorkspace=frame.locator(".workspace-shell[data-density]");
   assert.equal(await studioWorkspace.getAttribute("data-density"),await liveWorkspace.getAttribute("data-density"),"native workspace density applies in Studio");
   const preview=await cardSignature(frame);
   const semantic=v=>v.map(({box,...rest})=>rest);
   assert.deepEqual(semantic(preview),semantic(direct),'native copy, sections, dates, and order');
   if(width===375)assert.deepEqual(preview.map(x=>x.box.slice(0,2)),direct.map(x=>x.box.slice(0,2)),'mobile card dimensions');
   assert.equal(await frame.getByText('Manage Release Notes',{exact:true}).count(),0);
   const refresh=frame.getByRole('button',{name:'Refresh Changelog',exact:true});
   editor.set('error');await refresh.click();
   await frame.getByRole('alert').getByText('A temporary fixture failure',{exact:true}).waitFor();
   editor.set('empty');await frame.getByRole('button',{name:'Retry',exact:true}).click();
   await frame.getByText('New release notes will appear here when an update is published.',{exact:true}).waitFor();
   editor.set('ready');await refresh.click();
   await frame.getByText(base.title,{exact:true}).waitFor();
   assert.deepEqual(semantic(await cardSignature(frame)),semantic(direct));
   await scenario.getByRole('button',{name:'Public visitor',exact:true}).click();
   await frame.getByRole('heading',{name:'Sign In to Continue'}).waitFor();
   assert.equal(await frame.getByText(base.title,{exact:true}).count(),0,'cached member evidence is not rendered after downgrading preview');
   await scenario.getByRole('button',{name:'Signed-in member',exact:true}).click();
   await frame.getByText(base.title,{exact:true}).waitFor();
   await page.getByRole('button',{name:'Compare',exact:true}).click();
   const pair=page.locator('iframe[title="Native Changelog page preview"]');
   await pair.nth(1).waitFor();
   for(const n of [0,1]){
     const memberFrame=pair.nth(n).contentFrame();
     await memberFrame.getByText(base.title,{exact:true}).waitFor();
     assert.deepEqual(semantic(await cardSignature(memberFrame)),semantic(direct));
   }
   const href=await page.getByRole('link',{name:'Open saved draft preview in a new tab'}).getAttribute('href');
   assert.equal(href,'/admin/pages?savedPreview=route-changelog');
   const saved=await editor.ctx.newPage();
   await saved.clock.setFixedTime(freeze);await saved.goto(origin+href);
   const savedFrame=saved.frameLocator('iframe[title="Native Changelog page preview"]');
   await savedFrame.getByText(base.title,{exact:true}).waitFor();
   assert.deepEqual(semantic(await cardSignature(savedFrame)),semantic(direct));
   assert.equal(await saved.locator('iframe').count(),1);
   const unauthSaved=await guest.ctx.newPage();
   const deniedBefore=reads.length;
   const guestSession=unauthSaved.waitForResponse(r=>new URL(r.url()).pathname==='/api/session');
   await unauthSaved.goto(origin+href);
   assert.equal((await (await guestSession).json()).authenticated,false);
   await unauthSaved.waitForLoadState('networkidle');
   assert.equal(await unauthSaved.locator('iframe').count(),0);
   assert.equal(reads.length,deniedBefore,'anonymous direct saved URL does not fetch release notes');
   await Promise.all([guest.ctx.close(), native.ctx.close(), editor.ctx.close()]);
   console.log(width,'Changelog: native cards and dates, guest gate, loading, refresh/retry/empty/recovery, no admin links');
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(blocked,[]);
  assert.deepEqual(unknown,[]);
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
