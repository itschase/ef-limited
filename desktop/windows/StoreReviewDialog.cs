using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class StoreReviewDialog {
    static readonly string[] StoreDomains={"store.everfallcommunity.com","everfall.tebex.io"};
    static ReviewForm automaticForm;
    internal static void Show(IntPtr owner,string targetUrl,string dataDirectory,Func<string,bool> submit) {
        if(!AllowedCategoryUrl(targetUrl))return;
        if(automaticForm!=null) {
            if(automaticForm.Matches(targetUrl)) {
                automaticForm.ShowForUser(owner);
                return;
            }
            CancelAutomatic();
        }
        using(var form=new ReviewForm(owner,targetUrl,dataDirectory,submit))form.ShowDialog(new Owner(owner));
    }
    internal static void StartAutomatic(IntPtr owner,string targetUrl,string dataDirectory,Func<string,bool> submit,Action<string> failed) {
        if(!AllowedCategoryUrl(targetUrl)){if(failed!=null)failed("The selected storefront could not be opened safely.");return;}
        if(automaticForm!=null) {
            if(automaticForm.Matches(targetUrl)) {
                if(!automaticForm.IsUserVisible)automaticForm.RetryAutomatically();
                return;
            }
            CancelAutomatic();
        }
        var form=new ReviewForm(owner,targetUrl,dataDirectory,submit,true,failed);
        automaticForm=form;
        form.FormClosed+=(s,e)=>{if(automaticForm==form)automaticForm=null;};
        try {
            IntPtr handle=form.Handle;
            form.CreateControl();
            form.InitializeBrowser();
        } catch {
            form.ReportAutomaticFailure("The in-app browser could not be started.");
        }
    }
    internal static void CancelAutomatic() {
        if(automaticForm==null)return;
        var form=automaticForm;
        automaticForm=null;
        form.CancelAutomatic();
    }
    static bool AllowedCategoryUrl(string value) {
        Uri uri;
        if(!Uri.TryCreate(value,UriKind.Absolute,out uri)||uri.Scheme!="https"||!uri.IsDefaultPort||!String.IsNullOrEmpty(uri.UserInfo)||
            uri.AbsolutePath!="/category/limited-cars")return false;
        foreach(string domain in StoreDomains)if(String.Equals(uri.Host,domain,StringComparison.OrdinalIgnoreCase))return true;
        return false;
    }
    internal static int SelfTest(string dataDirectory) {
        const string url="https://store.everfallcommunity.com/category/limited-cars";
        const string packageUrl="https://store.everfallcommunity.com/package/123";
        bool challengeServed=false,categoryFetched=false,packageFetched=false,verified=false,finished=false,started=false;
        string failure="";
        using(var form=new Form {ClientSize=new Size(800,500),ShowInTaskbar=false}) {
            var browser=new WebView2 {Dock=DockStyle.Fill};
            form.Controls.Add(browser);
            using(var timeout=new System.Threading.Timer(_=>{if(!finished){failure="The challenge fixture timed out.";form.BeginInvoke((Action)(()=>form.Close()));}},null,15000,System.Threading.Timeout.Infinite)) {
                form.Shown+=async (s,e)=>{
                    try {
                        Directory.CreateDirectory(Path.Combine(dataDirectory,"StoreBrowser"));
                        var environment=await CoreWebView2Environment.CreateAsync(null,Path.Combine(dataDirectory,"StoreBrowser"));
                        await browser.EnsureCoreWebView2Async(environment);
                        await browser.CoreWebView2.Profile.ClearBrowsingDataAsync(
                            CoreWebView2BrowsingDataKinds.AllSite|CoreWebView2BrowsingDataKinds.DiskCache);
                        browser.CoreWebView2.AddWebResourceRequestedFilter(url,CoreWebView2WebResourceContext.All);
                        browser.CoreWebView2.AddWebResourceRequestedFilter(packageUrl,CoreWebView2WebResourceContext.All);
                        browser.CoreWebView2.WebResourceRequested+=(sender,args)=>{
                            if(String.Equals(args.Request.Uri,url,StringComparison.OrdinalIgnoreCase)&&
                                args.ResourceContext==CoreWebView2WebResourceContext.Document) {
                                challengeServed=true;
                                const string challenge="<html><title>Challenge fixture</title><body><button id='complete' onclick=\"window.chrome.webview.postMessage({state:'challenge-complete'})\">Complete challenge</button></body></html>";
                                args.Response=browser.CoreWebView2.Environment.CreateWebResourceResponse(
                                    new MemoryStream(Encoding.UTF8.GetBytes(challenge),false),403,"Fixture",
                                    "Content-Type: text/html; charset=utf-8\r\nSet-Cookie: fixture_session=accepted; Path=/; Secure; SameSite=None\r\n");
                                return;
                            }
                            if(String.Equals(args.Request.Uri,url,StringComparison.OrdinalIgnoreCase)&&
                                args.ResourceContext!=CoreWebView2WebResourceContext.Document) {
                                categoryFetched=true;
                                bool cookie=HasFixtureCookie(args.Request);
                                args.Response=browser.CoreWebView2.Environment.CreateWebResourceResponse(
                                    new MemoryStream(Encoding.UTF8.GetBytes("<html><body><a href='/package/123'>Limited car</a><p>"+new string('x',300)+"</p></body></html>"),false),
                                    cookie?200:403,"Fixture","Content-Type: text/html; charset=utf-8\r\n");
                                return;
                            }
                            if(String.Equals(args.Request.Uri,packageUrl,StringComparison.OrdinalIgnoreCase)) {
                                packageFetched=true;
                                bool cookie=HasFixtureCookie(args.Request);
                                const string package="<html><head><title>Fixture vehicle | Everfall</title><meta property='og:title' content='Fixture vehicle'><meta property='og:description' content='Package fixture'></head><body>Fixture</body></html>";
                                args.Response=browser.CoreWebView2.Environment.CreateWebResourceResponse(
                                    new MemoryStream(Encoding.UTF8.GetBytes(package),false),cookie?200:403,"Fixture",
                                    "Content-Type: text/html; charset=utf-8\r\n");
                            }
                        };
                        browser.NavigationCompleted+=async (sender,args)=>{
                            if(started)return;
                            started=true;
                            try {await browser.CoreWebView2.ExecuteScriptAsync("document.getElementById('complete').click()");}
                            catch(Exception error){failure=error.ToString();finished=true;form.Close();}
                        };
                        browser.CoreWebView2.WebMessageReceived+=(sender,args)=>{
                            try {
                                var message=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(args.WebMessageAsJson);
                                if(String.Equals(GetValue(message,"state") as string,"challenge-complete",StringComparison.Ordinal)) {
                                    failure="Challenge page signaled completion.";
                                    browser.CoreWebView2.ExecuteScriptAsync(ReviewForm.ScanScript(url,new string[0]));
                                    return;
                                }
                                failure="state="+Convert.ToString(GetValue(message,"state"))+
                                    " message="+Convert.ToString(GetValue(message,"message"));
                                var payload=GetValue(message,"payload") as Dictionary<string,object>;
                                var listings=GetValue(payload,"listings") as System.Collections.IList;
                                var listing=listings!=null&&listings.Count==1?listings[0] as Dictionary<string,object>:null;
                                verified=String.Equals(GetValue(message,"state") as string,"verified",StringComparison.Ordinal)&&
                                    GetValue(payload,"authoritative") is bool&&(bool)GetValue(payload,"authoritative")&&
                                    String.Equals(Convert.ToString(GetValue(listing,"id")),"123",StringComparison.Ordinal);
                            } catch(Exception error){failure=error.ToString();verified=false;}
                            finished=true;form.Close();
                        };
                        browser.CoreWebView2.Navigate(url);
                    } catch(Exception error){failure=error.ToString();finished=true;form.Close();}
                };
                form.ShowDialog();
            }
            browser.Dispose();
        }
        if(!finished||!challengeServed||!categoryFetched||!packageFetched||!verified) {
            Directory.CreateDirectory(dataDirectory);
            File.WriteAllText(Path.Combine(dataDirectory,"webview-self-test-failure.txt"),
                "finished="+finished+" challenge="+challengeServed+" category="+categoryFetched+
                " package="+packageFetched+" verified="+verified+"\n"+failure);
            return 1;
        }
        return AutomaticSelfTest(dataDirectory);
    }
    static int AutomaticSelfTest(string dataDirectory) {
        const string url="https://store.everfallcommunity.com/category/limited-cars";
        const string packageUrl="https://store.everfallcommunity.com/package/123";
        bool categoryFetched=false,packageFetched=false,submitted=false,finished=false;
        string failure="";
        Action<CoreWebView2> fixture=core=>{
            core.AddWebResourceRequestedFilter(url,CoreWebView2WebResourceContext.All);
            core.AddWebResourceRequestedFilter(packageUrl,CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(sender,args)=>{
                if(String.Equals(args.Request.Uri,url,StringComparison.OrdinalIgnoreCase)) {
                    categoryFetched=true;
                    string category="<html><body><h1>Limited Cars</h1><a href='/package/123'>Fixture car</a><p>"+new string('x',250)+"</p></body></html>";
                    args.Response=core.Environment.CreateWebResourceResponse(
                        new MemoryStream(Encoding.UTF8.GetBytes(category),false),200,"Fixture",
                        "Content-Type: text/html; charset=utf-8\r\n");
                    return;
                }
                if(String.Equals(args.Request.Uri,packageUrl,StringComparison.OrdinalIgnoreCase)) {
                    packageFetched=true;
                    const string package="<html><head><title>Fixture vehicle | Everfall</title><meta property='og:title' content='Fixture vehicle'></head><body>Fixture</body></html>";
                    args.Response=core.Environment.CreateWebResourceResponse(
                        new MemoryStream(Encoding.UTF8.GetBytes(package),false),200,"Fixture",
                        "Content-Type: text/html; charset=utf-8\r\n");
                }
            };
        };
        var form=new ReviewForm(IntPtr.Zero,url,dataDirectory,payload=>{submitted=true;return true;},true,
            message=>failure=message,fixture);
        form.FormClosed+=(s,e)=>finished=true;
        try {
            IntPtr handle=form.Handle;
            form.CreateControl();
            form.InitializeBrowser();
            var limit=DateTime.UtcNow.AddSeconds(20);
            while(!finished&&DateTime.UtcNow<limit) {
                Application.DoEvents();
                System.Threading.Thread.Sleep(10);
            }
        } finally {
            if(!finished)form.CancelAutomatic();
            form.Dispose();
        }
        if(finished&&categoryFetched&&packageFetched&&submitted)return 0;
        Directory.CreateDirectory(dataDirectory);
        File.WriteAllText(Path.Combine(dataDirectory,"automatic-webview-self-test-failure.txt"),
            "finished="+finished+" category="+categoryFetched+" package="+packageFetched+
            " submitted="+submitted+"\n"+failure);
        return 2;
    }
    static bool HasFixtureCookie(CoreWebView2WebResourceRequest request) {
        try {return request.Headers.GetHeader("Cookie").Contains("fixture_session=accepted");}
        catch {return false;}
    }
    static object GetValue(IDictionary<string,object> values,string key) {
        object value;return values!=null&&values.TryGetValue(key,out value)?value:null;
    }
    sealed class Owner:IWin32Window {
        public IntPtr Handle {get;private set;}
        internal Owner(IntPtr handle){Handle=handle;}
    }

    sealed class ReviewForm:Form {
        string targetUrl,dataDirectory;
        Func<string,bool> submit;
        Action<string> automaticFailure;
        Action<CoreWebView2> browserFixture;
        WebView2 browser;
        Panel toolbar;
        Label status;
        Button scanButton,loadButton,clearButton;
        LinkLabel runtimeLink;
        readonly JavaScriptSerializer json=new JavaScriptSerializer {MaxJsonLength=700000,RecursionLimit=12};
        System.Windows.Forms.Timer automaticTimer;
        bool scanPending,initialized,initializing,automaticMode,automaticFailureReported,automaticCancelled,closeWhenVerified;
        int automaticRetries;

        internal ReviewForm(IntPtr owner,string target,string data,Func<string,bool> send):base() {
            Initialize(owner,target,data,send,false,null,null);
        }

        internal ReviewForm(IntPtr owner,string target,string data,Func<string,bool> send,bool automatic,Action<string> failed):base() {
            Initialize(owner,target,data,send,automatic,failed,null);
        }

        internal ReviewForm(IntPtr owner,string target,string data,Func<string,bool> send,bool automatic,Action<string> failed,
            Action<CoreWebView2> fixture):base() {
            Initialize(owner,target,data,send,automatic,failed,fixture);
        }

        void Initialize(IntPtr owner,string target,string data,Func<string,bool> send,bool automatic,Action<string> failed,
            Action<CoreWebView2> fixture) {
            targetUrl=target;dataDirectory=data;submit=send;
            automaticMode=automatic;automaticFailure=failed;closeWhenVerified=automatic;browserFixture=fixture;
            Text="Review store challenge";ClientSize=new Size(1100,720);StartPosition=FormStartPosition.CenterParent;
            ShowInTaskbar=false;ShowIcon=false;Font=new Font("Segoe UI",9);
            if(automatic){StartPosition=FormStartPosition.Manual;Location=new Point(-32000,-32000);Opacity=0;FormBorderStyle=FormBorderStyle.None;}
            var content=new Panel {Dock=DockStyle.Fill,BackColor=PresenceTheme.Background};
            toolbar=new Panel {Dock=DockStyle.Top,Height=70,BackColor=PresenceTheme.Surface,Padding=new Padding(10,7,10,7),Visible=!automatic};
            var actions=new FlowLayoutPanel {Dock=DockStyle.Left,Width=490,WrapContents=false,BackColor=PresenceTheme.Surface};
            loadButton=new Button {Text="Load selected store",Name="LoadSelectedStore",Width=150,Height=30,Margin=new Padding(0,0,8,0)};
            scanButton=new Button {Text="Scan in this browser",Name="ScanStoreInBrowser",Width=155,Height=30,Enabled=false,Margin=new Padding(0,0,8,0)};
            clearButton=new Button {Text="Clear store browser data",Name="ClearStoreBrowserData",Width=160,Height=30};
            status=new Label {Name="StoreReviewStatus",Text="Starting the in-app browser…",AutoEllipsis=true,
                Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleLeft,Padding=new Padding(12,0,0,0),ForeColor=PresenceTheme.Muted};
            runtimeLink=new LinkLabel {Text="Get the Microsoft Edge WebView2 Runtime",Visible=false,Dock=DockStyle.Bottom,
                Height=20,TextAlign=ContentAlignment.MiddleRight,LinkColor=PresenceTheme.Text,BackColor=PresenceTheme.Surface};
            actions.Controls.AddRange(new Control[]{loadButton,scanButton,clearButton});
            toolbar.Controls.Add(status);toolbar.Controls.Add(actions);toolbar.Controls.Add(runtimeLink);
            browser=new WebView2 {Dock=DockStyle.Fill,Visible=false};
            content.Controls.Add(browser);content.Controls.Add(toolbar);
            Controls.Add(content);
            loadButton.Click+=(s,e)=>NavigateStore();
            scanButton.Click+=(s,e)=>{if(scanPending)CancelScan();else ScanStore();};
            clearButton.Click+=(s,e)=>ClearBrowserData();
            runtimeLink.LinkClicked+=(s,e)=>OpenRuntimeDownload();
            browser.NavigationStarting+=(s,e)=> {
                if(scanPending)CancelScan();
                if(!AllowedNavigation(e.Uri)){e.Cancel=true;status.Text="Navigation outside the selected store and Cloudflare challenge was blocked.";return;}
                status.Text="Loading the selected store…";
            };
            browser.NavigationCompleted+=(s,e)=> {
                if(automaticMode) {
                    if(e.IsSuccess)QueueAutomaticScan(1500);
                    else RetryAutomaticAfterFailure("The selected store page could not be loaded in the background.");
                    return;
                }
                if(e.IsSuccess){scanButton.Enabled=initialized;status.Text="Review the page, complete any challenge, then scan in this browser.";}
                else status.Text="The store page could not be loaded inside the app.";
            };
            browser.CoreWebView2InitializationCompleted+=(s,e)=> {
                if(!e.IsSuccess){ShowRuntimeError();ReportAutomaticFailure("The in-app browser could not be initialized.");}
            };
            Shown+=(s,e)=>InitializeBrowser();
            FormClosed+=(s,e)=>StopAutomaticTimer();
            PresenceTheme.Apply(this);
        }

        internal bool Matches(string value) { return String.Equals(targetUrl,value,StringComparison.OrdinalIgnoreCase); }
        internal bool IsUserVisible { get { return Visible&&!automaticMode; } }

        internal void InitializeBrowser() {
            if(initialized||initializing||automaticCancelled)return;
            initializing=true;
            InitializeBrowserAsync();
        }

        async void InitializeBrowserAsync() {
            try {
                Directory.CreateDirectory(Path.Combine(dataDirectory,"StoreBrowser"));
                var environment=await CoreWebView2Environment.CreateAsync(null,Path.Combine(dataDirectory,"StoreBrowser"));
                await browser.EnsureCoreWebView2Async(environment);
                if(automaticCancelled)return;
                if(browserFixture!=null)browserFixture(browser.CoreWebView2);
                browser.CoreWebView2.Settings.AreDevToolsEnabled=false;
                browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled=false;
                browser.CoreWebView2.NewWindowRequested+=(s,e)=>{e.Handled=true;if(AllowedNavigation(e.Uri))browser.CoreWebView2.Navigate(e.Uri);};
                browser.CoreWebView2.WebMessageReceived+=ReceiveBrowserMessage;
                initialized=true;browser.Visible=true;scanButton.Enabled=true;
                browser.CoreWebView2.Navigate(targetUrl);
            } catch {
                ShowRuntimeError();
                ReportAutomaticFailure("The in-app browser could not be initialized. Install or repair the WebView2 Runtime.");
            } finally {
                initializing=false;
            }
        }

        void ShowRuntimeError() {
            status.Text="The in-app browser could not start. Install the WebView2 Runtime, then retry.";
            runtimeLink.Visible=true;
        }

        void OpenRuntimeDownload() {
            try {
                Process.Start(new ProcessStartInfo("https://developer.microsoft.com/microsoft-edge/webview2/"){UseShellExecute=true});
            } catch {status.Text="Could not open the official WebView2 Runtime download page.";}
        }

        void NavigateStore() {
            if(!initialized)return;
            scanButton.Enabled=false;browser.CoreWebView2.Navigate(targetUrl);
        }

        async void ClearBrowserData() {
            if(!initialized||scanPending)return;
            clearButton.Enabled=false;
            try {
                await browser.CoreWebView2.Profile.ClearBrowsingDataAsync(
                    CoreWebView2BrowsingDataKinds.AllSite|CoreWebView2BrowsingDataKinds.DiskCache);
                status.Text="Store cookies, cache, and site storage were cleared from this PC.";
                browser.CoreWebView2.Navigate(targetUrl);
            } catch {status.Text="Store browser data could not be cleared.";}
            finally {clearButton.Enabled=true;}
        }

        async void ScanStore() {
            if(!initialized||scanPending)return;
            scanPending=true;scanButton.Enabled=false;loadButton.Enabled=false;clearButton.Enabled=false;
            scanButton.Text="Cancel scan";
            scanButton.Enabled=true;
            status.Text="Checking the store through this browser session…";
            try {
                string[] knownIds=LoadKnownIds();
                if(!scanPending)return;
                string script=ScanScript(targetUrl,knownIds);
                await browser.CoreWebView2.ExecuteScriptAsync(script);
            } catch {
                RetryAutomaticAfterFailure("The in-app browser scan could not be started.");
            }
        }

        async void CancelScan() {
            if(!scanPending)return;
            scanPending=false;
            try {await browser.CoreWebView2.ExecuteScriptAsync("window.__efLimitedScanController&&window.__efLimitedScanController.abort()");}
            catch {}
            FinishScan("The scan was canceled. Existing history was preserved.");
        }

        internal void ShowForUser(IntPtr owner) {
            automaticMode=false;automaticFailureReported=false;closeWhenVerified=true;
            StopAutomaticTimer();
            toolbar.Visible=true;Opacity=1;FormBorderStyle=FormBorderStyle.Sizable;StartPosition=FormStartPosition.Manual;
            var area=owner==IntPtr.Zero?Screen.PrimaryScreen.WorkingArea:Screen.FromHandle(owner).WorkingArea;
            Location=new Point(area.Left+(area.Width-Width)/2,area.Top+(area.Height-Height)/2);
            if(!Visible)Show(new Owner(owner));
            WindowState=FormWindowState.Normal;BringToFront();Activate();
        }

        internal void RetryAutomatically() {
            if(automaticCancelled)return;
            automaticMode=true;automaticFailureReported=false;automaticRetries=0;closeWhenVerified=true;
            StopAutomaticTimer();
            toolbar.Visible=false;Opacity=0;
            if(Visible)Hide();
            if(!initialized){InitializeBrowser();return;}
            if(scanPending)CancelScan();
            if(browser.CoreWebView2!=null)browser.CoreWebView2.Navigate(targetUrl);
        }

        internal void CancelAutomatic() {
            automaticCancelled=true;
            StopAutomaticTimer();
            Close();
        }

        internal void ReportAutomaticFailure(string message) {
            if(!automaticMode||automaticFailureReported||automaticCancelled)return;
            automaticFailureReported=true;
            if(automaticFailure!=null)automaticFailure(message);
        }

        void QueueAutomaticScan(int delay) {
            QueueAutomaticAction(delay,()=>ScanStore());
        }

        void RetryAutomaticAfterFailure(string message) {
            FinishScan(message);
            if(!automaticMode||automaticCancelled)return;
            if(automaticRetries>=3){ReportAutomaticFailure(message);return;}
            int delay=2500*(automaticRetries+1);
            automaticRetries++;
            QueueAutomaticAction(delay,()=> {
                if(initialized&&browser.CoreWebView2!=null)browser.CoreWebView2.Navigate(targetUrl);
                else ReportAutomaticFailure("The in-app browser is no longer available.");
            });
        }

        void QueueAutomaticAction(int delay,Action action) {
            if(!automaticMode||automaticCancelled||automaticFailureReported)return;
            StopAutomaticTimer();
            automaticTimer=new System.Windows.Forms.Timer {Interval=delay};
            automaticTimer.Tick+=(s,e)=>{
                automaticTimer.Stop();automaticTimer.Dispose();automaticTimer=null;
                if(automaticMode&&!automaticCancelled&&!automaticFailureReported)action();
            };
            automaticTimer.Start();
        }

        void StopAutomaticTimer() {
            if(automaticTimer==null)return;
            automaticTimer.Stop();automaticTimer.Dispose();automaticTimer=null;
        }

        void FinishScan(string message) {
            scanPending=false;scanButton.Text="Scan in this browser";scanButton.Enabled=initialized;
            loadButton.Enabled=true;clearButton.Enabled=true;status.Text=message;
        }

        void ReceiveBrowserMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
            Uri source,target;
            if(!scanPending||!Uri.TryCreate(e.Source,UriKind.Absolute,out source)||source.Scheme!="https"||
                !Uri.TryCreate(targetUrl,UriKind.Absolute,out target)||
                !String.Equals(source.Authority,target.Authority,StringComparison.OrdinalIgnoreCase))return;
            try {
                var message=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
                string state=Get(message,"state") as string;
                if(state!="verified") {
                    RetryAutomaticAfterFailure(Get(message,"message") as string??"The page could not be verified; stored history was preserved.");
                    return;
                }
                object payload;
                if(message==null||!message.TryGetValue("payload",out payload)||!IsValidPayload(payload))throw new InvalidDataException();
                string serialized=json.Serialize(payload);
                if(serialized.Length>512*1024||submit==null||!submit(serialized))throw new InvalidOperationException();
                status.Text="Verified results are being saved on this PC. You can close this window.";
                scanPending=false;scanButton.Text="Scan in this browser";scanButton.Enabled=false;
                loadButton.Enabled=false;clearButton.Enabled=true;
                if(closeWhenVerified)BeginInvoke((Action)(()=>Close()));
            } catch {
                RetryAutomaticAfterFailure("The browser result could not be safely submitted. Existing history was preserved.");
            }
        }

        bool IsValidPayload(object value) {
            var payload=value as Dictionary<string,object>;
            object verified=Get(payload,"verifiedStoreSync"),authoritative=Get(payload,"authoritative");
            if(payload==null||!(verified is bool&&(bool)verified)||
                !String.Equals(Get(payload,"source") as string,"windows-app",StringComparison.Ordinal)||
                !(authoritative is bool&&(bool)authoritative))return false;
            var listings=Get(payload,"listings") as System.Collections.IList;
            var soldOut=Get(payload,"confirmedSoldOutIds") as System.Collections.IList;
            return AllowedCategoryUrl(Get(payload,"targetUrl") as string)&&listings!=null&&listings.Count<=200&&
                soldOut!=null&&soldOut.Count<=1000;
        }

        string[] LoadKnownIds() {
            if(browserFixture!=null)return new string[0];
            try {
                string path=Path.Combine(dataDirectory,"windows-store-state.json");
                if(!File.Exists(path)||new FileInfo(path).Length>1024*1024)return new string[0];
                var data=json.Deserialize<Dictionary<string,object>>(File.ReadAllText(path,Encoding.UTF8));
                var ids=Get(data,"ids") as System.Collections.IList;
                if(ids==null)return new string[0];
                var result=new List<string>();
                foreach(var item in ids) {
                    string id=Convert.ToString(item);
                    if(Regex.IsMatch(id??"",@"\A\d{1,20}\z")&&!result.Contains(id))result.Add(id);
                    if(result.Count>=1000)break;
                }
                return result.ToArray();
            } catch {return new string[0];}
        }

        internal static string ScanScript(string url,string[] knownIds) {
            var uri=new Uri(url);
            var serializer=new JavaScriptSerializer{MaxJsonLength=700000,RecursionLimit=12};
            string domain=serializer.Serialize(uri.Host),known=serializer.Serialize(knownIds),target=serializer.Serialize(url);
            return @"(async function(){
const domain="+domain+@",knownIds="+known+@",targetUrl="+target+@",started=Date.now(),attempts=[],listings=[],confirmedSoldOutIds=[],controller=new AbortController();
window.__efLimitedScanController=controller;
const timeout=setTimeout(()=>controller.abort(),120000),requestOptions={credentials:'include',cache:'no-store',redirect:'follow',signal:controller.signal};
const challenge=(html,response)=>response.status===403||response.headers.get('cf-mitigated')==='challenge'||/Just a moment|cf-chl-|challenge-platform|challenges\.cloudflare\.com|Attention Required!/i.test(html.slice(0,5000));
const post=(state,message,payload)=>window.chrome.webview.postMessage({state:state,message:message,payload:payload});
const attempt=(url,status,html,note)=>attempts.push({url:url,httpStatus:status,cloudflareChallenge:challenge(html,{status:status,headers:{get:()=>null}}),responseLength:html.length,durationMs:0,note:note});
try{
const category=await fetch(targetUrl,requestOptions),html=await category.text(),blocked=challenge(html,category);
attempt(targetUrl,category.status,html,blocked?'Cloudflare challenge':('HTTP '+category.status));
if(blocked){post('challenge','The store returned a challenge in this browser. Complete it, then scan again.');return;}
if(new URL(category.url).origin!==new URL(targetUrl).origin){post('unverified','The store redirected outside the selected domain; verified history was preserved.');return;}
if(!category.ok){post('unverified','The store returned HTTP '+category.status+'; verified history was preserved.');return;}
const doc=new DOMParser().parseFromString(html,'text/html'),ids=Array.from(new Set(Array.from(doc.querySelectorAll('a[href]')).map(a=>{try{const u=new URL(a.href,location.origin),m=/^\/package\/(\d+)/.exec(u.pathname);return u.origin===location.origin&&m?m[1]:null}catch{return null}}).filter(Boolean))),empty=/no packages to display in this category|no packages in this category|this category is empty|no products in this category/i.test(doc.body?.innerText||'');
if(html.length<200||(!ids.length&&!empty)||(!/limited\s+cars|tebex|everfall/i.test(html)&&!ids.length)){post('unverified','The page did not match the selected Limited Cars category or confirm that it is empty.');return;}
if(ids.length>200){post('unverified','Too many listings were returned to safely verify in one scan.');return;}
for(const id of ids){
const url='https://'+domain+'/package/'+id,response=await fetch(url,requestOptions),text=await response.text(),blocked=challenge(text,response);
attempt(url,response.status,text,blocked?'Cloudflare challenge':('HTTP '+response.status));
if(blocked){post('challenge','Package '+id+' returned a challenge; verified history was preserved.');return;}
if(new URL(response.url).origin!==new URL(targetUrl).origin){post('unverified','A package redirected outside the selected domain; verified history was preserved.');return;}
if(!response.ok){post('unverified','Package '+id+' could not be verified; existing history was preserved.');return;}
const detail=new DOMParser().parseFromString(text,'text/html'),meta=(selector)=>detail.querySelector(selector)?.content||'',rawName=meta('meta[property=""og:title""]')||detail.title||'',name=rawName.replace(/\s*[|\-–]\s*Everfall.*$/i,'').trim().slice(0,140)||('Limited Vehicle #'+id),description=meta('meta[property=""og:description""]')||meta('meta[name=""description""]')||'',priceText=detail.body?.innerText||'',priceMatch=priceText.match(/(?:price|amount)[^\d]{0,24}(\d[\d,.]*\s*(?:USD|EUR|GBP|\$|€|£)?)/i),price=meta('meta[property=""product:price:amount""]')||priceMatch?.[1]||'',images=Array.from(new Set([meta('meta[property=""og:image""]'),...Array.from(detail.querySelectorAll('img[src]')).map(i=>i.src).filter(src=>/dunb17ur4ymx4\.cloudfront\.net\/(?:packages\/images|wysiwyg)\//i.test(src))].map(src=>{try{const u=new URL(src,location.origin);return u.protocol==='https:'?u.href:null}catch{return null}}).filter(Boolean))).slice(0,10);
listings.push({id:id,name:name,description:description.slice(0,2500),url:url,images:images,...(price?{price:price.slice(0,100)}:{})});
}
for(const id of knownIds){
if(ids.includes(String(id)))continue;
const url='https://'+domain+'/package/'+id,response=await fetch(url,requestOptions),text=await response.text(),blocked=challenge(text,response);
attempt(url,response.status,text,blocked?'Cloudflare challenge':('HTTP '+response.status));
if(blocked){post('challenge','A historical package returned a challenge; verified history was preserved.');return;}
if(new URL(response.url).origin!==new URL(targetUrl).origin){post('unverified','A historical package redirected outside the selected domain; prior history was preserved.');return;}
if(response.status===404||response.status===410)confirmedSoldOutIds.push(String(id));
else if(!response.ok){post('unverified','A historical package could not be verified; prior history was preserved.');return;}
}
const payload={verifiedStoreSync:true,source:'windows-app',scanId:'"+Guid.NewGuid().ToString()+@"',observedAt:Date.now(),targetUrl:targetUrl,httpStatus:category.status,cloudflareChallenge:false,responseLength:html.length,durationMs:Date.now()-started,runner:'EF Limited Presence (Windows in-app browser)',attempts:attempts.slice(0,10),listings:listings,confirmedSoldOutIds:confirmedSoldOutIds,authoritative:true};
post('verified','Verified '+listings.length+' listings through the in-app browser.',payload);
}catch(e){post(e&&e.name==='AbortError'?'cancelled':'unverified',e&&e.name==='AbortError'?'The in-app scan was canceled or timed out.':'The browser scan could not be completed; existing history was preserved.');}
finally{clearTimeout(timeout);if(window.__efLimitedScanController===controller)window.__efLimitedScanController=null;}
})();";
        }

        bool AllowedNavigation(string value) {
            if(String.Equals(value,"about:blank",StringComparison.OrdinalIgnoreCase))return true;
            Uri uri;
            if(!Uri.TryCreate(value,UriKind.Absolute,out uri)||uri.Scheme!="https"||!uri.IsDefaultPort||!String.IsNullOrEmpty(uri.UserInfo))return false;
            foreach(string domain in StoreDomains)if(String.Equals(uri.Host,domain,StringComparison.OrdinalIgnoreCase))return true;
            return String.Equals(uri.Host,"challenges.cloudflare.com",StringComparison.OrdinalIgnoreCase);
        }

        static object Get(IDictionary<string,object> values,string key) {
            object value;return values!=null&&values.TryGetValue(key,out value)?value:null;
        }

    }
}
