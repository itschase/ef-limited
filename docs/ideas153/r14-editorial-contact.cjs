const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const {createDefaultPresentationConfig} = require('../../src/shared/presentation.ts');
const {migratePresentationToGraph} = require('../../src/shared/graphMigration.ts');
const {projectVisitorGraph} = require('../../src/shared/publicGraphProjection.ts');
const port = 53994, origin = 'http://127.0.0.1:'+port;
const pages = [['about','/about','about-creator-credit'],['terms','/terms-of-service','terms-contact'],['privacy','/privacy-policy','privacy-contact']];
const creator = {id:'123456789012345678',username:'fixture-owner',githubUrl:'https://github.com/fixture-owner',email:'fixture@example.invalid',profile:{globalName:'Fixture Owner'}};
async function main(){
 const {createServer}=await import('vite');
 const server=await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-r14-contact',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  for(const width of (process.env.EF_EDITORIAL_CONTACT_STUDIO ? [] : [375,1280])){
   const baseline = {};
   for(const mode of ['inherit','authored','no-profile','disabled']) {
    const config=createDefaultPresentationConfig();
    config.pages.site.showCreatorContact=mode!=='disabled';
    config.pages.terms.showContact=mode!=='disabled';
    config.pages.privacy.showContact=mode!=='disabled';
    config.pages.terms.contactEmail=creator.email;
    config.pages.privacy.contactEmail=creator.email;
    const graph=migratePresentationToGraph(config);
    if(mode==='authored'){
     graph.documents['doc-about'].nodes['about-creator-credit'].props.nativeContactBannerHeight='compact';
     graph.documents['doc-terms'].nodes['terms-contact'].props.nativeContactBannerHeight='spacious';
    }
    const ctx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
    const unsafe=[];
    try {
     await ctx.route('**/*',async route=>{
      const req=route.request(), u=new URL(req.url());
      if(!['GET','HEAD'].includes(req.method())||u.origin!==origin){
       unsafe.push([req.method(),u.origin,u.pathname]);return route.abort();
      }
      if(u.pathname==='/api/public/presentation') return route.fulfill({json:{...config,source:'published',publicOrigin:origin,graph:projectVisitorGraph(graph,config.pages.home)}});
      if(u.pathname==='/api/session') return route.fulfill({json:{authenticated:false,user:null,creatorProfile:mode==='no-profile'?undefined:creator}});
      if(u.pathname.startsWith('/api/public/')) return route.fulfill({json:{}});
      if(u.pathname.startsWith('/api/')) {unsafe.push(u.pathname);return route.abort();}
      return route.continue();
     });
     for(const [key,path] of pages) {
      const page=await ctx.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      try {
       await page.goto(origin+path,{waitUntil:'domcontentloaded'});
       await page.locator('main').waitFor();
       const banner=page.locator('[data-contact-banner]');
       if(mode==='no-profile'||mode==='disabled') {
        await page.waitForLoadState('networkidle');
        assert.equal(await banner.count(),0);
       } else {
        await banner.waitFor();
        const gap=mode==='authored'?{about:128,terms:192,privacy:160}[key]:160;
        assert.equal(Math.round((await banner.boundingBox()).height),gap);
        const main=page.locator('main');
        const signature=await main.evaluate(el=>({text:el.innerText,
         headings:[...el.querySelectorAll('h1,h2,h3,h4')].map(n=>[n.tagName,n.innerText]),
         links:[...el.querySelectorAll('a[href]')].map(n=>[n.innerText,n.getAttribute('href'),n.target,n.rel])}));
        if(mode==='inherit') baseline[key]=signature;
        else assert.deepEqual(signature,baseline[key]);
        if(key!=='about'){
         const email=page.getByTitle('Select email address',{exact:true});
         assert.equal(await email.count(),1);
         {
          await email.click();assert.equal(await page.evaluate(()=>getSelection().toString()),await email.textContent());
          await email.press('Enter');assert.equal(await page.evaluate(()=>getSelection().toString()),await email.textContent());
         }
         const widths=await banner.evaluate(el=>[el.closest('[data-slot=card]').getBoundingClientRect().width,el.closest('main').querySelector('[data-slot=card]').getBoundingClientRect().width]);
         assert.equal(widths[0],widths[1]);
        }
       }
       assert.deepEqual(errors,[]);
       console.log('PASS editorial contact',width,key,mode);
      } finally {await page.close();}
     }
     assert.deepEqual(unsafe,[]);
    } finally {await ctx.close();}
   }
  }

  if(process.env.EF_EDITORIAL_CONTACT_STUDIO){
   const config=createDefaultPresentationConfig();
   config.pages.site.showCreatorContact=true;
   const graph=migratePresentationToGraph(config), bundle={...config,graph};
   const ctx=await browser.newContext({viewport:{width:1850,height:1000},serviceWorkers:'block'});
   const unexpected=[];
   try {
    await ctx.route('**/*',async route=>{
     const req=route.request(),u=new URL(req.url());
     if(!['GET','HEAD'].includes(req.method())||u.origin!==origin){unexpected.push(u.href);return route.abort();}
     if(u.pathname==='/api/session') return route.fulfill({json:{authenticated:true,user:{id:creator.id,username:'Synthetic Admin',isAdmin:true},creatorProfile:creator}});
     if(u.pathname==='/api/admin/pages-editor') return route.fulfill({json:{bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changes:[],changedPages:[]}}});
     if(u.pathname==='/api/public/presentation') return route.fulfill({json:{...config,source:'published',publicOrigin:origin,graph:projectVisitorGraph(graph,config.pages.home)}});
     if(u.pathname.startsWith('/api/')) return route.fulfill({json:{}});
     return route.continue();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(6500);
    await page.goto(origin+'/admin/pages?mode=studio',{waitUntil:'domcontentloaded'});
    await page.getByLabel('Route and document').click();
    await page.getByRole('option',{name:/^\/about(?:\s|$)/}).click();
    const banner=page.frameLocator('iframe[title="Native About page preview"]').locator('[data-contact-banner]');
    const height=async()=>Math.round((await banner.boundingBox()).height);
    await banner.waitFor();
    assert.equal(await height(),160);
    await page.getByText('Creator Attribution & Contact',{exact:true}).first().click();
    const control=page.getByLabel('Contact banner height',{exact:true});
    await control.click();
    await page.getByRole('option',{name:'Compact (128 px)',exact:true}).click();
    assert.equal(await height(),128);
    await control.click();
    await page.getByRole('option',{name:'Use original height (160 px)',exact:true}).click();
    assert.equal(await height(),160);
    assert.deepEqual(unexpected,[]);
    console.log('PASS Studio About contact inspector 160 → 128 → 160');
   } finally {await ctx.close();}
  }

 } finally {await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
