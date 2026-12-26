param([Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$out=New-Item -Path $OutputDirectory -ItemType Directory -Force
if ($out.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Choose a normal output directory, not a reparse point.' }
$zip=Join-Path $out.FullName 'EF-Limited-Presence-1.3.21-windows-x64.zip'
if (Test-Path -LiteralPath $zip) { throw "Release ZIP already exists: $zip" }
$stage=Join-Path $out.FullName ("stage-" + [guid]::NewGuid().ToString("N"))
$buildOutput=@(& (Join-Path $PSScriptRoot 'Build-PresenceTray.ps1') -OutputDirectory $stage)
$exe=[string]($buildOutput | Select-Object -Last 1)
if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Windows desktop build did not produce an executable.' }
if ([Diagnostics.FileVersionInfo]::GetVersionInfo($exe).FileVersion -ne '1.3.21.0') { throw 'Windows binary version mismatch.' }
$readme=Join-Path $PSScriptRoot 'Release-readme.txt'
$readmeText=Get-Content -LiteralPath $readme -Raw
if ($readmeText -notmatch '(?is)upgrading\s+from\s+1\.3\.20\s+must\s+install\s+this\s+official\s+ZIP\s+manually\s+once') {
    throw 'Release notes must document the one-time manual ZIP upgrade from 1.3.20.'
}
Copy-Item -LiteralPath $readme -Destination (Join-Path $stage 'Read me.txt')
$privacyTerms=Join-Path $PSScriptRoot '..\..\privacy and terms for WebView 2.md'
if (!(Test-Path -LiteralPath $privacyTerms -PathType Leaf)) { throw 'Windows app Privacy and Terms document is missing.' }
Copy-Item -LiteralPath $privacyTerms -Destination (Join-Path $stage 'Privacy and terms for WebView 2.md')
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open($zip,[IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in Get-ChildItem -LiteralPath $stage -Recurse -File) {
        $entryName=$file.FullName.Substring($stage.Length+1).Replace('\','/')
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$entryName,[IO.Compression.CompressionLevel]::Optimal)
    }
} finally { $archive.Dispose() }
$expected=@('EF Limited Presence.exe','Read me.txt','Privacy and terms for WebView 2.md','Runtime/Watcher-brand.ico','Runtime/presence.mjs','Runtime/watcher-activity.mjs',
    'Runtime/Microsoft.Web.WebView2.Core.dll','Runtime/Microsoft.Web.WebView2.WinForms.dll','Runtime/WebView2Loader.dll')
$expectedWebViewFiles=@('Runtime/Microsoft.Web.WebView2.Core.dll','Runtime/Microsoft.Web.WebView2.WinForms.dll','Runtime/WebView2Loader.dll')
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try {
    $actual=@($archive.Entries | ForEach-Object {$_.FullName} | Sort-Object)
    if (Compare-Object ($expected | Sort-Object) $actual) { throw 'Unexpected entries in the Windows release ZIP.' }
    $webViewFiles=@($actual | Where-Object {$_ -match '^Runtime/(Microsoft\.Web\.WebView2\..*|WebView2Loader)\.dll$'})
    if (Compare-Object ($expectedWebViewFiles | Sort-Object) $webViewFiles) { throw 'Windows release ZIP must contain exactly the expected WebView2 runtime files.' }
    $actual
} finally { $archive.Dispose() }
$hash=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath ($zip+'.sha256') -Encoding Ascii -Value ($hash+'  '+[IO.Path]::GetFileName($zip))
"$hash  $zip"
