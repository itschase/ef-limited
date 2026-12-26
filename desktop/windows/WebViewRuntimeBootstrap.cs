using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;

internal static class WebViewRuntimeBootstrap {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr LoadLibrary(string path);

    internal static void Initialize(string runtimeDirectory) {
        AppDomain.CurrentDomain.AssemblyResolve+=delegate(object sender,ResolveEventArgs args) {
            string file=new AssemblyName(args.Name).Name+".dll";
            string path=Path.Combine(runtimeDirectory,file);
            return File.Exists(path)?Assembly.LoadFrom(path):null;
        };
        string loader=Path.Combine(runtimeDirectory,"WebView2Loader.dll");
        if(File.Exists(loader))LoadLibrary(loader);
    }
}
