param(
    [Parameter(Mandatory=$true)][string]$OutputDirectory
)
$ErrorActionPreference='Stop'
$app=New-Item -Path $OutputDirectory -ItemType Directory -Force
if ($app.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Choose a normal app directory, not a reparse point.' }
$runtime=New-Item -Path (Join-Path $app.FullName 'Runtime') -ItemType Directory -Force
if ($runtime.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'The app Runtime cannot be a reparse point.' }
$exe=Join-Path $app.FullName 'EF Limited Presence.exe'
if (Get-Process 'EF Limited Presence' -ErrorAction SilentlyContinue | Where-Object Path -eq $exe) { throw 'Quit the running tray app before upgrading.' }
$dotnet=Get-Command dotnet -ErrorAction SilentlyContinue
if (!$dotnet) { throw '.NET SDK is required to build the Windows desktop app.' }
$build=Join-Path $app.FullName ('.build-'+[guid]::NewGuid().ToString('N'))
try {
    & $dotnet.Source build (Join-Path $PSScriptRoot 'EF-Limited-Presence.csproj') --configuration Release --output $build --nologo
    if ($LASTEXITCODE) { throw 'Windows desktop build failed.' }
    Copy-Item -LiteralPath (Join-Path $build 'EF Limited Presence.exe') -Destination $exe -Force
    foreach ($file in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')) {
        $source=Join-Path $build $file
        if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw "WebView2 build output is missing $file." }
        Copy-Item -LiteralPath $source -Destination $runtime.FullName -Force
    }
    $loader=Get-ChildItem -LiteralPath $build -Filter 'WebView2Loader.dll' -Recurse -File |
        Where-Object FullName -Match '[\\/]win-x64[\\/]native[\\/]WebView2Loader\.dll$' | Select-Object -First 1
    if (!$loader) { throw 'The x64 WebView2 native loader was not found in the build output.' }
    Copy-Item -LiteralPath $loader.FullName -Destination (Join-Path $runtime.FullName 'WebView2Loader.dll') -Force
} finally {
    if (Test-Path -LiteralPath $build) { Remove-Item -LiteralPath $build -Recurse -Force }
}
foreach ($file in @('presence.mjs','watcher-activity.mjs','Watcher-brand.ico')) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $runtime.FullName -Force
}
Write-Output $exe
