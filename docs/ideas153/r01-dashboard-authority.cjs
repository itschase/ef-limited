const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createDefaultPresentationConfig}=require('../../src/shared/presentation.ts');
const port=53995, origin='http://127.0.0.1:'+port;
const idA='990000000000000011',idB='990000000000000012',actor='990000000000000001';
const bundle=createDefaultPresentationConfig();
const server=(id,name,channelId,channelName)=>({id,name,iconUrl:null,isOwner:false,isInstalled:true,status:'active',
 statusReason:'Configured',config:{channelId,channelName,channelMissing:false,roleIds:[],environment:'test'},
 widgets:[],channels:[{id:channelId,name:channelName,type:0,canView:true,canSend:true,canEmbed:true}],
 roles:[],controlsError:null,inviteUrl:origin+'/fixture-invite'});
const a=server(idA,'Fixture Alpha','990000000000000021','alpha-alerts');
const b=server(idB,'Fixture Beta','990000000000000022','beta-private');
const path=id=>'/dashboard/servers/'+id+'/settings';
(async()=>{
 const {createServer}=await import('vite');
 const vite=await createServer({configLoader:'runner',envFile:false,logLevel:'error',
   server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
 let browser;
 try{
  await vite.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for(const width of [375,1280]){
   const faults=[],reads=[],writes=[];
   const page=await browser.newPage({viewport:{width,height:950},timezoneId:'UTC',serviceWorkers:'block'});
   page.setDefaultTimeout(15000);
   page.on('pageerror',e=>faults.push(e.message));
   let signed=true, unavailable=false, servers=[a,b];
   await page.context().route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname;
    if(url.origin!==origin)return route.abort();
    if(!['GET','HEAD'].includes(req.method())){writes.push(req.method()+' '+p);return route.abort();}
    if(!p.startsWith('/api/'))return route.continue();
    reads.push(p);
    if(p==='/api/session')return route.fulfill({json:signed?{authenticated:true,user:{id:actor,username:'Fixture manager',isAdmin:false}}
      :{authenticated:false,user:null}});
    if(p==='/api/dashboard/servers'&&unavailable)return route.fulfill({status:503,json:{error:'Fixture server list unavailable'}});
    if(p==='/api/dashboard/servers')return route.fulfill({status:signed?200:401,json:{servers:signed?servers:[],
      appId:'990000000000000002',publicOrigin:origin,refreshedAt:1796000000000,previewListings:[],widgetTemplates:[],monitorStatus:null}});
    const role=/^\/api\/dashboard\/servers\/(\d+)\/notification-role$/.exec(p);
    if(role){
      if(!signed||!servers.some(server=>server.id===role[1])){
        faults.push('protected role read for unavailable target');return route.fulfill({status:403,json:{error:'Fixture target denied'}});
      }
      return route.fulfill({json:{enabled:false,mode:'existing',roles:[],roleIds:[],canEnable:false,canRestyle:false}});
    }
    if(p==='/api/public/presentation')return route.fulfill({json:bundle});
    if(['/api/preferences','/api/user/preferences'].includes(p))return route.fulfill({json:{}});
    faults.push('unexpected API: '+p);return route.abort();
   });
   const gate=page.getByText(/This server isn't available to your current Discord account/);
   const open=pathname=>page.goto(origin+pathname,{waitUntil:'domcontentloaded'});
   for(const [target,other,channel] of [[a,b,'alpha-alerts'],[b,a,'beta-private']]){
    await open(path(target.id));
    await page.getByText('Managing '+target.name,{exact:true}).waitFor();
    assert.equal(await page.getByText('Managing '+other.name,{exact:true}).count(),0);
    assert.ok(await page.getByText(new RegExp(channel)).count()>0);
    assert.equal(await gate.count(),0);
   }
   assert.ok(reads.includes('/api/dashboard/servers/'+idA+'/notification-role'));
   assert.ok(reads.includes('/api/dashboard/servers/'+idB+'/notification-role'));
   servers=[a];await page.reload({waitUntil:'domcontentloaded'});
   await gate.waitFor();
   assert.equal(await page.getByText('Managing Fixture Beta',{exact:true}).count(),0);
   assert.equal(await page.getByText(/beta-private/).count(),0);
   servers=[a,{...b,isInstalled:false,status:'not_installed',statusReason:'Bot has not joined this server yet.'}];
   await page.reload({waitUntil:'domcontentloaded'});
   await page.getByText('Everfall Limited Watcher is not installed on this server.',{exact:true}).waitFor();
   assert.equal(await page.getByText('Managing Fixture Beta',{exact:true}).count(),0);
   assert.equal(await page.getByRole('link',{name:'Invite Bot',exact:true}).count(),1);
   unavailable=true;await open(path(idA));
   await page.getByText('Fixture server list unavailable',{exact:true}).waitFor();
   assert.equal(await page.getByText('Managing Fixture Alpha',{exact:true}).count(),0);
   unavailable=false;
   await page.getByRole('button',{name:'Retry',exact:true}).click();
   await page.getByText('Managing Fixture Alpha',{exact:true}).waitFor();
   const before=reads.filter(endpoint=>endpoint==='/api/dashboard/servers').length;
   signed=false;await page.reload({waitUntil:'domcontentloaded'});
   await page.getByRole('heading',{name:'Sign In to Continue',exact:true}).waitFor();
   assert.equal(await page.getByText('Managing Fixture Alpha',{exact:true}).count(),0);
   assert.equal(reads.filter(endpoint=>endpoint==='/api/dashboard/servers').length,before);
   assert.deepEqual(writes,[]);assert.deepEqual(faults,[]);
   console.log('PASS dashboard target switch, revocation, not-installed, outage/retry and signed-out privacy at',width);
   await page.context().close();
  }
 }finally{await browser?.close();vite.httpServer?.closeAllConnections();await vite.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
