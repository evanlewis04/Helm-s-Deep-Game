# Use from a built tree after producing the reports.
# .\tools\package.ps1             Creates a sibling Rainward-2.0.zip once.
# .\tools\package.ps1 -Verify     Verifies a built tree or extracted archive.
# .\tools\package.ps1 -Inventory  Counts staged files without changing anything.
[CmdletBinding(DefaultParameterSetName='Build')]
param(
 [Parameter(ParameterSetName='Verify')][switch]$Verify,
 [Parameter(ParameterSetName='Inventory')][switch]$Inventory
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$prefix = $root + '\'
$project = 'Rainward-2.0'
$target = Join-Path (Split-Path -Path $root -Parent) ($project + '.zip')
$ledger = 'reports/SHA256SUMS.txt'
$roots = @('dist','public','src','tests','tools','reports','evidence')
$documents = @(
  'ASSETS.md','HANDOFF.md','README.md','STATUS.md','package.json','package-lock.json','tsconfig.json','vite.config.ts',
  'serve.mjs','index.html','Play.cmd','Rainward-2.0.html','Developer.html','Field-studies.html','Breach-replays.html',
  'Rainward-2.0-Gameplay.mp4'
)
$utf8 = [System.Text.UTF8Encoding]::new($false)
$files = [System.Collections.Generic.List[string]]::new()
function Add-ReleaseFile([System.IO.FileInfo]$file) {
  if(-not $file.FullName.StartsWith($prefix,[System.StringComparison]::OrdinalIgnoreCase)){ throw "Outside build tree: $file" }
  if($file.Attributes -band [System.IO.FileAttributes]::ReparsePoint){ throw "Linked file: $file" }
  $relative = $file.FullName.Substring($prefix.Length).Replace('\','/')
  if($relative -eq $ledger){return}
  if($relative -match '(^|/)(node_modules|work|__pycache__|\.git|\.env|\.DS_Store|Thumbs\.db)(/|$)' -or $relative -match '\.(pyc|log|tmp|bak)$'){ return }
  if($relative -match '[\x00-\x1f:]'){ throw "Invalid file name: $relative" }
  $files.Add($relative)
}
foreach($name in $documents){ Add-ReleaseFile (Get-Item -LiteralPath (Join-Path $root $name)) }
foreach($folder in $roots){
  $dir = Get-Item -LiteralPath (Join-Path $root $folder)
  if($dir.Attributes -band [System.IO.FileAttributes]::ReparsePoint){ throw "Linked directory: $folder" }
  foreach($item in (Get-ChildItem -LiteralPath $dir.FullName -File -Recurse)){ Add-ReleaseFile $item }
}
$files.Sort([System.StringComparer]::Ordinal)
[long]$size = 0
foreach($path in $files){$size += (Get-Item -LiteralPath (Join-Path $root $path)).Length}
Write-Output ("Selected {0} files, {1:N1} MiB before compression" -f $files.Count,($size/1MB))
if($Inventory){return}
foreach($path in @('dist/index.html','reports/Design.md','reports/Measurements.md','reports/Performance.html','reports/Results.md','reports/studies/gameplay.json','reports/studies/patrol-ash.json','reports/studies/patrol-ward.json')){
 if(-not $files.Contains($path)){ throw "Missing component: $path" }
}
$hashPath = Join-Path $root $ledger
if(-not $Verify -and (Test-Path -LiteralPath $target)){throw "Existing archive kept intact. Choose a clean output location before packaging: $target"}
$hashLines = [System.Collections.Generic.List[string]]::new()
foreach($path in $files){
 $hash = (Get-FileHash -LiteralPath (Join-Path $root $path) -Algorithm SHA256).Hash.ToLowerInvariant()
 $hashLines.Add($hash + '  ' + $path)
}
if($Verify){
 $expect = [System.IO.File]::ReadAllLines($hashPath,$utf8)
 $different = Compare-Object -ReferenceObject $expect -DifferenceObject $hashLines.ToArray() -CaseSensitive
 if($different){$different | Format-Table -AutoSize; throw "SHA-256 mismatch in the release tree"}
 Write-Output "Verified SHA-256 for all $($hashLines.Count) release files."
 return
}
[System.IO.File]::WriteAllText($hashPath,($hashLines -join [char]10) + [char]10,$utf8)
$files.Add($ledger)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($target,[System.IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($path in $files){
   $level = [System.IO.Compression.CompressionLevel]::Optimal
   if($path -match '\.(jpeg|jpg|png|woff2|mp4|webp|ogg)$'){$level=[System.IO.Compression.CompressionLevel]::NoCompression}
   [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $root $path),($project + '/' + $path),$level)
 }
}finally{$zip.Dispose()}
$archive = [System.IO.Compression.ZipFile]::OpenRead($target)
try{
 if($archive.Entries.Count -ne $files.Count){throw "Archive is incomplete"}
 foreach($entry in $archive.Entries){
   if(-not $entry.FullName.StartsWith($project + '/')){throw "Unexpected archive path"}
   $rel = $entry.FullName.Substring($project.Length+1)
   if(-not $files.Contains($rel) -or $entry.Length -ne (Get-Item -LiteralPath (Join-Path $root $rel)).Length){throw "Archive mismatch: $rel"}
 }
}finally{$archive.Dispose()}
Write-Output "$($files.Count) entries in $target"
Write-Output ("SHA-256  " + (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash)

