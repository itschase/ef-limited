// Offline Pages Studio publish-review and inspector applicability coverage.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const {migratePresentationToGraph}=require('../../src/shared/graphMigration.ts');
const bundle=createDefaultPresentationConfig();bundle.graph=migratePresentationToGraph(bundle);
const port=Number(process.env.EF_WITNESS_PORT||53952),origin='http://127.0.0.1:'+port;
const impact={routes:[
 {routeId:'route-home',path:'/',projectedChanges:1,nonPublishedChanges:2,unverifiedChanges:0,examples:['Hero spacing']},
 {routeId:'route-features',path:'/features',projectedChanges:1,nonPublishedChanges:0,unverifiedChanges:0,examples:['Metadata width']},
 {routeId:'route-about',path:'/about',projectedChanges:0,nonPublishedChanges:0,unverifiedChanges:1,examples:['Unknown block setting']},
],truncated:true};
const changes=[{field:'Legacy headline',before:'Previously saved text',after:'New saved text'}];
const markup={id:'live-11111111',publishedAt:1796000000000};
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-publication-impact',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const errors=[],mutations=[],external=[],seen=[];
  async function open(graphImpact,width){
    const ctx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
    await ctx.route('**/*',async route=>{
      const r=route.request(),u=new URL(r.url()),p=u.pathname;
      if(!['GET','HEAD'].includes(r.method())){mutations.push(r.method()+' '+p);return route.abort();}
      if(u.origin==='https://fonts.googleapis.com'&&p==='/css2')return route.fulfill({contentType:'text/css',body:''});
      if(u.origin!==origin){external.push(u.origin);return route.abort();}
      if(p==='/api/session')return route.fulfill({json:{authenticated:true,user:{id:'123456789012345678',username:'Fixture operator',isAdmin:true}}});
      if(p==='/api/admin/pages-editor'){
        seen.push('editor:'+width);
        return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:12,active:markup,hasDraft:true,pageCount:8,moduleCount:45,history:[],changes,changedPages:['Home','Features'],...(graphImpact?{graphImpact}:{})}}});
      }
      if(p==='/api/public/presentation')return route.fulfill({json:{...bundle,source:'published',graph:undefined}});
      if(p.startsWith('/api/'))return route.fulfill({json:{listings:[]}});
      return route.continue();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(13000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/admin/pages?mode=studio');
    return {ctx,page};
  }
  async function review(page){
    await page.getByRole('button',{name:'Review & publish',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Publish saved website draft?'});
    await dialog.waitFor();
    await dialog.getByText('Review changed fields (1)',{exact:true}).click();
    await dialog.getByText('Legacy headline',{exact:true}).waitFor();
    await dialog.getByText('Previously saved text',{exact:false}).waitFor();
    await dialog.getByText('New saved text',{exact:false}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Publish website',exact:true}).isEnabled(),true);
    return dialog;
  }
  const {ctx,page}=await open(impact,1440);
  const dialog=await review(page);
  await assertImpact(dialog);
  await dialog.getByRole('button',{name:'Keep editing',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await assertApplicability(page);
  await ctx.close();

  const legacy=await open(undefined,375);
  const legacyDialog=await review(legacy.page);
  assert.equal(await legacyDialog.getByText('Hero spacing',{exact:true}).count(),0,'no impact invented for old response shape');
  await legacy.page.keyboard.press('Escape');await legacyDialog.waitFor({state:'hidden'});
  await legacy.ctx.close();
  assert.deepEqual(seen,['editor:1440','editor:375']);
  assert.deepEqual(errors,[]);
  assert.deepEqual(mutations,[]);
  console.log('PASS per-route publish impact, previous changed fields, optional metadata, focused inspector badges, and cancel; no HTTP mutations or external traffic.');
 }finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function assertImpact(dialog){
 const impact=dialog.getByRole('region',{name:'Publish impact',exact:true});
 await impact.getByRole('heading',{name:'What the saved Studio edits affect',exact:true}).waitFor();
 await impact.getByText('Draft-only changes will not appear on the live page.',{exact:true}).waitFor();
 const row=path=>impact.locator('li:has(p:text-is('+JSON.stringify(path)+'))');
 assert.match(await row('/').innerText(),/Live fields\s+1[\s\S]*Draft only\s+2/);
 assert.match(await row('/features').innerText(),/Live fields\s+1/);
 assert.match(await row('/about').innerText(),/Not verified\s+1/);
 await row('/').getByText('Examples to review: Hero spacing',{exact:true}).waitFor();
 await row('/features').getByText('Examples to review: Metadata width',{exact:true}).waitFor();
 await row('/about').getByText('Examples to review: Unknown block setting',{exact:true}).waitFor();
 await impact.getByRole('status').getByText(/^This is a partial list/).waitFor();
}
async function assertApplicability(page){
 const homeHero=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Home hero$/})});
 await homeHero.locator('summary').click();
 await homeHero.getByText('Publishes here',{exact:true}).waitFor();
 await page.locator('[data-tree-node-id="home-listings-section"]').click();
 await page.getByLabel('Section title',{exact:true}).waitFor();
 for(const label of ['Section badge','Section title','Section subtitle']){
   const field=page.locator('label').filter({hasText:new RegExp('^'+label+'$')});
   await field.locator('..').getByText('Applies on publish',{exact:true}).waitFor();
 }
 await page.locator('[data-tree-node-id="home-listings-collection"]').click();
 await page.getByRole('tab',{name:'Data & Rules',exact:true}).click();
 const count=page.locator('label').filter({hasText:/^Home cards/});
 await count.waitFor();
 const sort=page.locator('label').filter({hasText:/^Sort Field$/});
 await sort.waitFor();
 assert.equal(await sort.locator('..').getByText('Applies on publish',{exact:true}).count(),0,'unsupported sort must not claim publication');
 await page.getByText('Unmarked controls apply to the Studio composition only.',{exact:true}).waitFor();
}
