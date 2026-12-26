using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;

internal static class WebViewRuntimeBootstrap {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr LoadLibrary(string path);

    internal static void Initialize(string runtimeDirectory) {
        AppDomain.CurrentDomain.AssemblyResolve+=delegate(object sender,ResolveEventArgs args) {
            string name=new AssemblyName(args.Name).Name;
            if(name!="Microsoft.Web.WebView2.Core"&&name!="Microsoft.Web.WebView2.WinForms")return null;
            string path=Path.Combine(runtimeDirectory,name+".dll");
            if(!File.Exists(path))return null;
            var file=new FileInfo(path);
            if(file.Length<=0||file.Length>8*1024*1024)throw new BadImageFormatException();
            return Assembly.Load(File.ReadAllBytes(path));
        };
        string loader=Path.Combine(runtimeDirectory,"WebView2Loader.dll");
        if(File.Exists(loader))LoadLibrary(loader);
    }
}
