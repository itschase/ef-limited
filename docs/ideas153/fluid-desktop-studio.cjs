const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const { createDefaultPresentationConfig } = require("../../src/shared/presentation.ts");
const port = Number(process.env.EF_WITNESS_PORT || 53840);
const origin = "http://127.0.0.1:" + port;
const bundle = createDefaultPresentationConfig();
bundle.pages.about.showHeader=false;
(async () => {
  const { createServer } = await import("vite");
  const server = await createServer({ configLoader:"runner", envFile:false, logLevel:"error",
    cacheDir:"node_modules/.vite-fluid-canvas-" + port, server:{ host:"127.0.0.1",port,strictPort:true,hmr:false } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless:true });
    const context = await browser.newContext({viewport:{width:3200,height:1200},serviceWorkers:"block"});
    const writes=[], errors=[];
    await context.route("**/*", async route => {
      const req=route.request(), u=new URL(req.url());
      if (u.origin!==origin) return route.abort();
      if (!["GET","HEAD"].includes(req.method())) { writes.push(req.method()+" "+u.pathname); return route.abort(); }
      if (!u.pathname.startsWith("/api/")) return route.continue();
      const json = u.pathname === "/api/admin/pages-editor"
        ? { bundle,activeBundle:bundle,publication:{revision:1,active:{publishedAt:1796000000000},history:[],changedPages:[],changes:[]} }
        : u.pathname === "/api/session" ? { authenticated:true,user:{id:"123456789012345678",username:"Fluid Canvas Fixture",isAdmin:true} }
          : u.pathname === "/api/public/presentation" ? { ...bundle, source:"published" }
            : u.pathname.includes("listings") ? { listings:[] } : {};
      return route.fulfill({json});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(origin+"/admin/pages?mode=studio",{timeout:60000,waitUntil:"domcontentloaded"});
    const iframe = page.locator("iframe[title^='Public page preview at']");
    const stage = iframe.locator("../..");
    await iframe.waitFor();
    const width = () => iframe.evaluate(el => ({
      actual:el.contentWindow.innerWidth,
      outer:el.getBoundingClientRect().width,
      offset:el.getBoundingClientRect().left-el.parentElement.parentElement.getBoundingClientRect().left,
      stage:el.parentElement.parentElement.clientWidth,
      pageOverflow:document.documentElement.scrollWidth > window.innerWidth+1,
    }));
    const fits = (m) => {
      assert.ok(Math.abs(m.stage-m.outer) < 2,JSON.stringify(m));
      assert.ok(Math.abs(m.stage-m.actual)<2,JSON.stringify(m));
      assert.ok(Math.abs(m.offset)<2,JSON.stringify(m));
      assert.equal(m.pageOverflow,false,JSON.stringify(m));
    };
    const wide = await width();
    assert.ok(wide.stage>1280,JSON.stringify(wide));
    assert.equal(await stage.getAttribute("data-preview-width"),"fluid");
    fits(wide);
    await page.setViewportSize({width:2048,height:1100});
    const smaller = await width();
    assert.ok(smaller.stage<wide.stage,JSON.stringify(smaller));
    fits(smaller);
    await page.getByLabel("Desktop width",{exact:true}).selectOption("1280");
    assert.equal((await width()).actual,1280);
    await page.getByRole("button",{name:"Tablet 768px",exact:true}).click();
    assert.equal((await width()).actual,768);
    await page.getByRole("button",{name:"Mobile 375px",exact:true}).click();
    const mobile = await width();
    assert.equal(mobile.actual,375);
    assert.equal(mobile.pageOverflow,false);
    assert.equal(await page.getByRole("button",{name:"Mobile 375px",exact:true}).getAttribute("aria-pressed"),"true");
    assert.equal(await iframe.evaluate(el => el.contentWindow.matchMedia("(min-width: 640px)").matches),false);
    await page.getByRole("button",{name:"Desktop preview",exact:true}).click();
    assert.equal((await width()).actual,1280);
    await page.getByLabel("Desktop width",{exact:true}).selectOption("fluid");
    fits(await width());
    await page.getByLabel("Route and document").click();
    await page.getByRole("option",{name:/^\/about\b/}).click();
    await page.locator("summary").filter({hasText:/^About page layout$/}).click();
    await page.getByLabel("Content width",{exact:true}).selectOption("narrow");
    const about = page.frameLocator("iframe[title='Native About page preview']");
    const mission = about.getByText(bundle.pages.about.missionHeading,{exact:true});
    await mission.waitFor();
    assert.ok(await mission.evaluate(el=>Boolean(el.closest("section.max-w-3xl"))));
    assert.equal(await about.locator("h1").count(),0);
    await page.getByRole("button",{name:/^Undo:/}).click();
    assert.equal(await mission.evaluate(el=>Boolean(el.closest("section.max-w-3xl"))),false);
    await page.getByRole("button",{name:"Mobile 375px",exact:true}).click();
    await mission.waitFor();
    assert.equal(await about.locator("main").evaluate(el=>el.ownerDocument.defaultView.innerWidth),375);
    assert.equal(await about.locator("main").evaluate(el=>el.ownerDocument.documentElement.scrollWidth > 375),false);
    assert.equal(await about.locator("h1").count(),0);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log("PASS fluid desktop stage",wide.actual+" px -> "+smaller.actual+" px; fixed desktop/tablet/mobile 1280/768/375; About mission layout stays editable without reviving approved hidden header; no overflow, saves or browser errors.");
  } finally { await browser?.close(); server.httpServer?.closeAllConnections(); await server.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
