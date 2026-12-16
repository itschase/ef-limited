// Offline native Features artwork projection. All API and artwork responses are loopback fixtures.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'D:/Caches/ef-links-browser/node_modules/playwright-core');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const { migratePresentationToGraph } = require('../../src/shared/graphMigration.ts');
const { projectVisitorGraph } = require('../../src/shared/publicGraphProjection.ts');
const port = Number(process.env.EF_WITNESS_PORT || 53982), origin = 'http://127.0.0.1:' + port;
const makeListing = (id, isAvailable, detectedAt) => ({
  id, isAvailable, detectedAt, name: 'Fixture Vehicle ' + id, description: '',
  url: origin + '/vehicles/' + id, images: [origin + '/media/listings/' + id + '/0'],
});
const listings = [makeListing('1', false, 1796000000010), makeListing('2', true, 1796000000000)];
const activeArt = origin + '/media/artwork/active.webp', bannerArt = origin + '/media/artwork/banner.webp';
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJgAAAABJRU5ErkJggg==','base64');
const variants = [
  { name:'shared active slot', ids:'2', tab:true, showcase:true },
  { name:'tab removed', ids:'2', tab:false, showcase:true },
  { name:'showcase removed', ids:'2', tab:true, showcase:false },
  { name:'both removed', ids:'', tab:false, showcase:false },
  { name:'shared banner', ids:'', banner:true, tab:true, showcase:true },
  { name:'announcement union', ids:'1,2', announcement:true, tab:true, showcase:true },
];
async function main(){
  const {createServer} = await import('vite');
  const server = await createServer({configLoader:'runner',envFile:false,logLevel:'error',cacheDir:'node_modules/.vite-r12-artwork',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
  let browser;
  try {
    await server.listen();
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    for (const width of [1440,375]) for (const variant of variants) {
      const config = createDefaultPresentationConfig();
      config.widgetDefault={...config.widgetDefault,showFeaturedImage:true,galleryMode:variant.banner?'generated_banner':'widget_slot'};
      config.announcements={...config.announcements,
        inStock:{...config.announcements.inStock,galleryMode:'none'},
        soldOut:{...config.announcements.soldOut,galleryMode:variant.announcement?'widget_slot':'none'},
      };
      const graph=migratePresentationToGraph(config), doc=graph.documents['doc-features'];
      if (!variant.tab) {
        delete doc.nodes['features-previews-widget'];
        doc.nodes['features-previews'].props.featuresLiveWidgetPreviewRemoved=true;
      }
      if (!variant.showcase) {
        delete doc.nodes['features-widget_showcase-widget'];
        doc.nodes['features-widget_showcase'].props.featuresShowcaseWidgetRemoved=true;
      }
      const context = await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});
      try {
        const reads=[], mutations=[], unexpected=[];
        await context.route('**/*', async route => {
          const request=route.request(), url=new URL(request.url()), p=url.pathname;
          if (!['GET','HEAD'].includes(request.method())) {mutations.push([request.method(),p]);return route.abort();}
          if (url.origin!==origin) return route.abort();
          if (p.startsWith('/media/')) return route.fulfill({contentType:'image/png',body:image});
          if (p==='/api/session') return route.fulfill({json:{authenticated:false,user:null}});
          if (p==='/api/public/presentation' && (!variant.tab || variant.banner)) await new Promise(resolve=>setTimeout(resolve,450));
          if (p==='/api/public/presentation') return route.fulfill({json:{...config,source:'published',publicOrigin:origin,graph:projectVisitorGraph(graph,config.pages.home)}});
          if (p==='/api/public/heartbeat') return route.fulfill({json:{catalogVersion:23,presentationVersion:0}});
          if (p==='/api/public/listings' || p==='/api/public/home-listings') return route.fulfill({json:{listings,catalogVersion:23}});
          if (p==='/api/public/gallery-artwork') {
            const ids=url.searchParams.get('ids'), banner=url.searchParams.get('banner')==='1';
            reads.push([ids,banner]);
            return route.fulfill({json:{widget:Object.fromEntries(ids.split(',').filter(Boolean).map(id=>[id,{url:id==='2'?activeArt:null,slot:0}])),banner:banner?bannerArt:null}});
          }
          if (p.startsWith('/api/')) { unexpected.push(p);return route.fulfill({json:{}}); }
          return route.continue();
        });
        const page=await context.newPage(), errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/features',{waitUntil:'domcontentloaded'});
        await page.getByText('Preview Listing:',{exact:true}).waitFor();
        const showcase=page.getByRole('heading',{name:config.pages.features.sectionText?.['features-text-17'] ?? 'A Live Status Board for Your Discord Server'}).locator('xpath=ancestor::section[1]');
        const tab=page.getByRole('tab',{name:'Live Widget',exact:true});
        const expected=variant.banner?bannerArt:activeArt;
        if (variant.tab) {
          await tab.click();
          await page.getByRole('tabpanel').locator('img[src="'+expected+'"]').waitFor();
        } else assert.equal(await tab.count(),0,variant.name+' omits Live Widget tab');
        if (variant.showcase) await showcase.locator('img[src="'+expected+'"]').waitFor();
        else assert.equal(await showcase.locator('[data-preview-region="widget-heading"]').count(),0,variant.name+' omits showcase embed and preserves section');
        // Wait for the settled listing/version query. A framework abort/restart of
        // an identical request is not the same as two different artwork keys.
        await page.waitForLoadState('networkidle');
        assert.deepEqual([...new Set(reads.map(v=>JSON.stringify(v)))],variant.ids||variant.banner?[JSON.stringify([variant.ids,Boolean(variant.banner)])]:[],variant.name);
        assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert.deepEqual(mutations,[]);
        console.log(width+' '+variant.name+': '+JSON.stringify(reads));
      } finally { await context.close(); }
    }
  } finally {
    await browser?.close();server.httpServer?.closeAllConnections();await server.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
