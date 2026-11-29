param(
    [switch]$ServerOnly,
    [switch]$Desktop,
    [string]$WebRoot,
    [switch]$HideConsole
)

$ErrorActionPreference = "Stop"

function Hide-LumenConsole {
    try {
        Add-Type -Name LumenConsole -Namespace LumenNative -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
'@
        $handle = [LumenNative.LumenConsole]::GetConsoleWindow()
        if ($handle -ne [IntPtr]::Zero) {
            [LumenNative.LumenConsole]::ShowWindow($handle, 0) | Out-Null
        }
    } catch {
    }
}

if ($HideConsole) {
    Hide-LumenConsole
}
$script:root = $PSScriptRoot
if ([string]::IsNullOrEmpty($script:root)) {
    $script:root = Split-Path -Parent $MyInvocation.MyCommand.Path
}
$script:local = Join-Path $env:LOCALAPPDATA "Lumen"
$script:logFile = Join-Path $script:local "lumen-app.log"
$script:readyFile = Join-Path $script:local "server-ready.txt"
$script:port = 8791
$script:baseUrl = "http://127.0.0.1:$($script:port)/"
$script:edgeProfile = Join-Path $script:local "edge-profile"
$script:mutex = $null
$script:started = $false

New-Item -ItemType Directory -Force -Path $script:local, $script:edgeProfile | Out-Null

function Write-Log([string]$message) {
    try {
        $line = (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $message
        Add-Content -LiteralPath $script:logFile -Value $line -Encoding UTF8
    } catch {
    }
}

function Show-Error([string]$message) {
    Write-Log ("ERROR " + $message)
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            $message,
            "Lumen",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    } catch {
    }
}

function Test-LumenServer {
    try {
        $request = [System.Net.WebRequest]::Create($script:baseUrl + "__lumen")
        $request.Timeout = 800
        $response = $request.GetResponse()
        $response.Close()
        return $true
    } catch {
        return $false
    }
}

function Find-Edge {
    $candidates = New-Object System.Collections.Generic.List[string]
    if (${env:ProgramFiles(x86)}) {
        $candidates.Add((Join-Path ${env:ProgramFiles(x86)} "Microsoft\Edge\Application\msedge.exe"))
    }
    if ($env:ProgramFiles) {
        $candidates.Add((Join-Path $env:ProgramFiles "Microsoft\Edge\Application\msedge.exe"))
    }
    if ($env:LOCALAPPDATA) {
        $candidates.Add((Join-Path $env:LOCALAPPDATA "Microsoft\Edge\Application\msedge.exe"))
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            return $candidate
        }
    }
    return $null
}

function Get-AppWindowProcesses {
    try {
        return @(
            Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
                Where-Object {
                    $_.CommandLine -and
                    $_.CommandLine.IndexOf($script:edgeProfile, [System.StringComparison]::OrdinalIgnoreCase) -ge 0 -and
                    $_.CommandLine -notmatch "--type="
                }
        )
    } catch {
        return @()
    }
}

function Test-AppWindow {
    foreach ($item in Get-AppWindowProcesses) {
        $process = Get-Process -Id $item.ProcessId -ErrorAction SilentlyContinue
        if ($process -and $process.MainWindowHandle -ne 0) {
            return $true
        }
    }
    return $false
}

function Stop-AppBrowser {
    foreach ($item in Get-AppWindowProcesses) {
        Stop-Process -Id $item.ProcessId -Force -ErrorAction SilentlyContinue
    }
    try {
        Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
            Where-Object {
                $_.CommandLine -and
                $_.CommandLine.IndexOf($script:edgeProfile, [System.StringComparison]::OrdinalIgnoreCase) -ge 0
            } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    } catch {
    }
}

function Start-LumenWindow([string]$edge) {
    Add-Type -AssemblyName System.Windows.Forms
    $area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    $maxWidth = [Math]::Max(900, $area.Width - 80)
    $maxHeight = [Math]::Max(620, $area.Height - 80)

    if ($Desktop) {
        $width = [Math]::Min(1440, [Math]::Max(1120, $area.Width - 120))
        $height = [Math]::Min(940, [Math]::Max(720, $area.Height - 80))
    } else {
        $width = [Math]::Min(1280, [Math]::Max(1024, $area.Width - 160))
        $height = [Math]::Min(880, [Math]::Max(680, $area.Height - 100))
    }

    $width = [Math]::Min($width, $maxWidth)
    $height = [Math]::Min($height, $maxHeight)
    $left = $area.Left + [Math]::Max(0, [int](($area.Width - $width) / 2))
    $top = $area.Top + [Math]::Max(0, [int](($area.Height - $height) / 2))

    $arguments = @(
        "--app=$($script:baseUrl)",
        "--user-data-dir=`"$($script:edgeProfile)`"",
        "--window-size=$width,$height",
        "--window-position=$left,$top",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-sync",
        "--disable-background-mode",
        "--disable-background-networking",
        "--disable-features=msEdgeSidebarV2,msEdgeUndoBar,Translate"
    ) -join " "

    Write-Log "launching Edge ${width}x${height} at ${left},${top}"
    Start-Process -FilePath $edge -ArgumentList $arguments -WorkingDirectory (Split-Path $edge) | Out-Null
}

try {
    $createdNew = $false
    $script:mutex = New-Object System.Threading.Mutex($true, "Local\LumenDesktopApp", [ref]$createdNew)
    if (-not $createdNew) {
        exit 0
    }

    if ([string]::IsNullOrEmpty($WebRoot)) {
        $WebRoot = Join-Path $script:root "web"
    }
    $WebRoot = [System.IO.Path]::GetFullPath($WebRoot)
    if (-not (Test-Path -LiteralPath (Join-Path $WebRoot "index.html"))) {
        throw "Не найдены файлы интерфейса. Проверьте папку web рядом с Lumen.ps1."
    }

    $serverSource = Join-Path $script:root "LumenWebServer.cs"
    if (-not (Test-Path -LiteralPath $serverSource)) {
        throw "Не найден файл LumenWebServer.cs. Переустановите Lumen."
    }

    Write-Log "start $($MyInvocation.MyCommand.Path) serverOnly=$ServerOnly desktop=$Desktop"
    Remove-Item -LiteralPath $script:readyFile -Force -ErrorAction SilentlyContinue
    Add-Type -Path $serverSource

    try {
        [LumenServer]::Start($WebRoot, $script:port, (Join-Path $script:local "lumen-server.log"))
    } catch {
        throw "Не удалось запустить локальный сервер на порту $($script:port). Закройте программу, которая использует этот порт, и попробуйте снова."
    }

    Set-Content -LiteralPath $script:readyFile -Value "$($script:port)" -Encoding ASCII
    $script:started = $true

    $ready = $false
    for ($i = 0; $i -lt 50; $i++) {
        if (Test-LumenServer) {
            $ready = $true
            break
        }
        Start-Sleep -Milliseconds 100
    }
    if (-not $ready) {
        throw "Локальный сервер не ответил. Перезапустите Lumen."
    }
    Write-Log "server ready on $($script:port)"

    if ($ServerOnly) {
        Write-Log "server-only mode"
        while ($true) {
            Start-Sleep -Seconds 1
        }
    }

    $edge = Find-Edge
    if (-not $edge) {
        throw "Не найден Microsoft Edge. Lumen использует Edge как движок окна."
    }

    # Remove a stale window from a killed previous session, then open a fresh
    # one. The mutex above already prevents a second running instance.
    Stop-AppBrowser
    Start-Sleep -Milliseconds 350
    Start-LumenWindow $edge

    $appeared = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-AppWindow) {
            $appeared = $true
            break
        }
    }
    if (-not $appeared) {
        throw "Окно Lumen не появилось. Проверьте, что Microsoft Edge установлен и запускается."
    }
    Write-Log "window ready"

    $missing = 0
    while ($true) {
        Start-Sleep -Seconds 1
        if (Test-AppWindow) {
            $missing = 0
        } else {
            $missing++
            if ($missing -ge 5) {
                Write-Log "window closed"
                break
            }
        }
    }
} catch {
    Show-Error $_.Exception.Message
} finally {
    if ($script:started) {
        try {
            [LumenServer]::Stop()
        } catch {
        }
    }
    Remove-Item -LiteralPath $script:readyFile -Force -ErrorAction SilentlyContinue
    if (-not $ServerOnly) {
        Stop-AppBrowser
    }
    if ($script:mutex) {
        try {
            $script:mutex.ReleaseMutex()
        } catch {
        }
    }
    Write-Log "exit"
}
