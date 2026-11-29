param(
    [switch]$Silent,
    [switch]$RemoveData,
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
$script:target = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:logFile = Join-Path $env:TEMP "LumenUninstall.log"

function Write-UninstallLog([string]$message) {
    try {
        $line = (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $message
        Add-Content -LiteralPath $script:logFile -Value $line -Encoding UTF8
    } catch {
    }
}

function Stop-LumenProcesses {
    try {
        $escaped = [Regex]::Escape($script:target)
        Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -and $_.CommandLine -match $escaped -and $_.CommandLine -match "Lumen\.ps1" } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    } catch {
    }

    $profile = Join-Path $env:LOCALAPPDATA "Lumen\edge-profile"
    try {
        Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($profile, [System.StringComparison]::OrdinalIgnoreCase) -ge 0 } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    } catch {
    }

    try {
        Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
            Where-Object {
                $_.Name -in @("Lumen.exe", "LumenHost.exe") -and
                $_.ExecutablePath -and
                $_.ExecutablePath.StartsWith($script:target, [System.StringComparison]::OrdinalIgnoreCase)
            } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    } catch {
    }

    Start-Sleep -Milliseconds 600
}

function Remove-LumenShortcuts {
    $desktop = [Environment]::GetFolderPath("Desktop")
    Remove-Item -LiteralPath (Join-Path $desktop "Lumen.lnk") -Force -ErrorAction SilentlyContinue

    $programs = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
    Remove-Item -LiteralPath (Join-Path $programs "Lumen.lnk") -Force -ErrorAction SilentlyContinue
    $folder = Join-Path $programs "Lumen"
    if (Test-Path -LiteralPath $folder) {
        Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Schedule-SelfDelete {
    $temp = Join-Path $env:TEMP ("lumen-remove-" + [Guid]::NewGuid().ToString("N") + ".ps1")
    $escapedTarget = $script:target.Replace("'", "''")
    $lines = @(
        "Start-Sleep -Seconds 2",
        "Remove-Item -LiteralPath '$escapedTarget' -Recurse -Force -ErrorAction SilentlyContinue",
        "Remove-Item -LiteralPath `$MyInvocation.MyCommand.Path -Force -ErrorAction SilentlyContinue"
    )
    [System.IO.File]::WriteAllText($temp, ($lines -join "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
    Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$temp`"" -WindowStyle Hidden | Out-Null
}

try {
    if (-not $Silent) {
        Add-Type -AssemblyName System.Windows.Forms
        $answer = [System.Windows.Forms.MessageBox]::Show(
            "Удалить Lumen с этого компьютера?",
            "Удаление Lumen",
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question
        )
        if ($answer -ne [System.Windows.Forms.DialogResult]::Yes) {
            exit 0
        }

        $dataAnswer = [System.Windows.Forms.MessageBox]::Show(
            "Удалить также настройки, сохранённые треки и кэш?`n`nОни находятся в %LOCALAPPDATA%\Lumen. Если оставить их, при повторной установке библиотека сохранится.",
            "Lumen",
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question,
            [System.Windows.Forms.MessageBoxDefaultButton]::Button2
        )
        $RemoveData = $dataAnswer -eq [System.Windows.Forms.DialogResult]::Yes
    }

    Write-UninstallLog "uninstall start"
    Stop-LumenProcesses
    Remove-LumenShortcuts
    Remove-Item -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumen" -Recurse -Force -ErrorAction SilentlyContinue

    if ($RemoveData) {
        $dataRoot = Join-Path $env:LOCALAPPDATA "Lumen"
        if (Test-Path -LiteralPath $dataRoot) {
            Remove-Item -LiteralPath $dataRoot -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    Schedule-SelfDelete
    Write-UninstallLog "uninstall complete"

    if (-not $Silent) {
        [System.Windows.Forms.MessageBox]::Show(
            "Lumen удалён.",
            "Lumen",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Information
        ) | Out-Null
    }
    exit 0
} catch {
    Write-UninstallLog ("ERROR " + $_.Exception.ToString())
    if (-not $Silent) {
        try {
            Add-Type -AssemblyName System.Windows.Forms
            [System.Windows.Forms.MessageBox]::Show(
                "Не удалось удалить Lumen: " + $_.Exception.Message,
                "Lumen",
                [System.Windows.Forms.MessageBoxButtons]::OK,
                [System.Windows.Forms.MessageBoxIcon]::Error
            ) | Out-Null
        } catch {
        }
    }
    exit 1
}
