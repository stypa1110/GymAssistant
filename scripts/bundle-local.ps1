# Windows x64 fallback for an offline .NET 11.0.100 SDK installation.
$ErrorActionPreference='Stop'
$root='C:\Program Files\dotnet'
[Reflection.Assembly]::LoadFrom("$root\sdk\11.0.100\Microsoft.NET.HostModel.dll") | Out-Null
$out="$PWD\artifacts\WebView"
$tmp="$PWD\artifacts\bundle"
New-Item -ItemType Directory -Force $out,$tmp | Out-Null
$name='GymAssistant'
$src="$PWD\artifacts\NativeFiles"
$hostFile="$root\packs\Microsoft.NETCore.App.Host.win-x64\11.0.0\runtimes\win-x64\native\singlefilehost.exe"
[Microsoft.NET.HostModel.AppHost.HostWriter]::CreateAppHost($hostFile,"$tmp\$name.exe","$name.dll",$true,"$src\$name.dll",$false,$false,$null)
$runtime=Get-Content "$src\$name.runtimeconfig.json" -Raw | ConvertFrom-Json -AsHashtable
$runtime.runtimeOptions.includedFrameworks=$runtime.runtimeOptions.frameworks
$runtime.runtimeOptions.Remove('frameworks')
$runtime | ConvertTo-Json -Depth 50 | Set-Content "$tmp\$name.runtimeconfig.json" -Encoding utf8NoBOM
$deps=Get-Content "$src\$name.deps.json" -Raw | ConvertFrom-Json -AsHashtable
$target=$deps.runtimeTarget.name
$rid="$target/win-x64"
$deps.runtimeTarget.name=$rid
$deps.targets[$rid]=$deps.targets[$target]
$deps.targets[$target]=@{}
$files=[Collections.Generic.List[Microsoft.NET.HostModel.Bundle.FileSpec]]::new()
foreach($fx in $runtime.runtimeOptions.includedFrameworks){
 $dir="$root\shared\$($fx.name)\11.0.0"
 $part=Get-Content "$dir\$($fx.name).deps.json" -Raw | ConvertFrom-Json -AsHashtable
 foreach($key in $part.targets[$rid].Keys){
  $deps.targets[$rid][$key]=$part.targets[$rid][$key]
  $deps.libraries[$key]=$part.libraries[$key]
 }
 foreach($item in Get-ChildItem "$dir\*.dll"){
  if($files.BundleRelativePath -contains $item.Name){continue}
  if($item.Name -notin 'hostpolicy.dll','coreclr.dll','clretwrc.dll'){
   $files.Add([Microsoft.NET.HostModel.Bundle.FileSpec]::new($item.FullName,$item.Name))
  }
 }
}
foreach($dll in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'){
 $files.Add([Microsoft.NET.HostModel.Bundle.FileSpec]::new((Join-Path $src $dll),$dll))
}
$deps.targets[$rid]["GymAssistant/1.0.0"].native=@{'WebView2Loader.dll'=@{}}
$deps | ConvertTo-Json -Depth 50 | Set-Content "$tmp\$name.deps.json" -Encoding utf8NoBOM
foreach($file in "$tmp\$name.exe","$src\$name.dll","$tmp\$name.deps.json","$tmp\$name.runtimeconfig.json"){
 $files.Add([Microsoft.NET.HostModel.Bundle.FileSpec]::new($file,[IO.Path]::GetFileName($file)))
}
$bundler=[Microsoft.NET.HostModel.Bundle.Bundler]::new("$name.exe",$out,'BundleNativeBinaries, EnableCompression',[Runtime.InteropServices.OSPlatform]::Windows,'X64',[Version]'11.0',$false,$name,$false)
$bundler.GenerateBundle($files)
