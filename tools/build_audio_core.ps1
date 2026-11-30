$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$core = Join-Path $root "native\audio-core"
$gpp = Join-Path $env:LOCALAPPDATA "Programs\w64devkit\w64devkit\bin\g++.exe"

if (-not (Test-Path $gpp)) {
    $candidate = Get-Command g++ -ErrorAction SilentlyContinue
    if ($candidate) {
        $gpp = $candidate.Source
    } else {
        throw "g++ not found. Install w64devkit or MinGW-w64 and retry."
    }
}

& $gpp -std=c++17 -O2 -DNDEBUG -shared `
    -static-libgcc -static-libstdc++ `
    -I "$core\include" -I "$core\third_party" `
    "$core\src\audio_core.cpp" `
    -o "$core\LumenAudio.dll" `
    -lole32 -lwinmm -luuid -lshlwapi

if ($LASTEXITCODE -ne 0) { throw "audio core build failed" }

$target = Join-Path $root "build\pc-native\LumenAudio.dll"
$parent = Split-Path $target -Parent
if (Test-Path $parent) {
    Copy-Item "$core\LumenAudio.dll" $target -Force
}

Write-Host "LumenAudio.dll:" (Get-Item "$core\LumenAudio.dll").Length "bytes"
