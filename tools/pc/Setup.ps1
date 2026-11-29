param(
    [string]$InstallDir,
    [switch]$Silent,
    [switch]$NoDesktopShortcut,
    [switch]$NoStartMenuShortcut,
    [switch]$NoLaunch,
    [switch]$NoRegistry,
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
$script:source = $PSScriptRoot
$script:version = "1.4-preview"
$script:appName = "Lumen"
$script:setupLog = Join-Path $env:TEMP "LumenSetup.log"
$script:installed = $false

function Write-SetupLog([string]$message) {
    try {
        $line = (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $message
        Add-Content -LiteralPath $script:setupLog -Value $line -Encoding UTF8
    } catch {
    }
}

function Show-SetupError([string]$message) {
    Write-SetupLog ("ERROR " + $message)
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            $message,
            "Установка Lumen",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    } catch {
    }
}

function Get-DefaultInstallDir {
    return (Join-Path $env:LOCALAPPDATA "Programs\Lumen")
}

function Stop-LumenProcesses([string]$target) {
    try {
        $escaped = [Regex]::Escape($target)
        Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -and $_.CommandLine -match $escaped -and $_.CommandLine -match "Lumen\.ps1" } |
            ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    } catch {
    }

    try {
        Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
            Where-Object {
                $_.Name -in @("Lumen.exe", "LumenHost.exe") -and
                $_.ExecutablePath -and
                $_.ExecutablePath.StartsWith($target, [System.StringComparison]::OrdinalIgnoreCase)
            } |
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
        Get-NetTCPConnection -LocalPort 8791 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
            $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)" -ErrorAction SilentlyContinue
            $isLumen = $owner -and (
                $owner.Name -in @("Lumen.exe", "LumenHost.exe") -or
                ($owner.Name -eq "powershell.exe" -and $owner.CommandLine -match "Lumen")
            )
            if ($isLumen) {
                Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {
    }

    Start-Sleep -Milliseconds 700
}

function Copy-LumenFiles([string]$target) {
    $required = @(
        "web\index.html",
        "Lumen.ps1",
        "LumenWebServer.cs",
        "Lumen.vbs",
        "Lumen.ico",
        "Uninstall.ps1",
        "Uninstall.vbs"
    )
    foreach ($item in $required) {
        $path = Join-Path $script:source $item
        if (-not (Test-Path -LiteralPath $path)) {
            throw "В установочном наборе нет файла: $item"
        }
    }

    New-Item -ItemType Directory -Force -Path $target | Out-Null
    $webTarget = Join-Path $target "web"
    if (Test-Path -LiteralPath $webTarget) {
        Remove-Item -LiteralPath $webTarget -Recurse -Force
    }
    Copy-Item -LiteralPath (Join-Path $script:source "web") -Destination $webTarget -Recurse -Force

    $files = @(
        "Lumen.ps1",
        "LumenWebServer.cs",
        "Lumen.vbs",
        "Lumen.ico",
        "Uninstall.ps1",
        "Uninstall.vbs"
    )
    foreach ($item in $files) {
        Copy-Item -LiteralPath (Join-Path $script:source $item) -Destination (Join-Path $target $item) -Force
    }

    foreach ($optional in @("Lumen.exe", "README.txt", "ПК-ЗАПУСК.txt", "УСТАНОВКА.txt")) {
        $path = Join-Path $script:source $optional
        if (Test-Path -LiteralPath $path) {
            Copy-Item -LiteralPath $path -Destination (Join-Path $target $optional) -Force
        }
    }

    Set-Content -LiteralPath (Join-Path $target "version.txt") -Value $script:version -Encoding ASCII

    # The script shell serves web/ directly. Old extracted copies from the
    # native launcher are safe to remove and only take up space.
    $dataRoot = Join-Path $env:LOCALAPPDATA "Lumen"
    if (Test-Path -LiteralPath $dataRoot) {
        Get-ChildItem -LiteralPath $dataRoot -Directory -Filter "app-*" -ErrorAction SilentlyContinue |
            ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
        Get-ChildItem -LiteralPath $dataRoot -Directory -Filter "extract-*" -ErrorAction SilentlyContinue |
            ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
        Remove-Item -LiteralPath (Join-Path $dataRoot "server-ready.txt") -Force -ErrorAction SilentlyContinue
    }
}

function New-LumenShortcut([string]$path, [string]$target, [string]$arguments, [string]$coolIcon, [string]$workingDirectory, [string]$description) {
    $parent = Split-Path -Parent $path
    if ($parent) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($path)
    $shortcut.TargetPath = Join-Path $env:SystemRoot "System32\wscript.exe"
    $shortcut.Arguments = $arguments
    $shortcut.WorkingDirectory = $workingDirectory
    $shortcut.IconLocation = "$coolIcon,0"
    $shortcut.Description = $description
    $shortcut.WindowStyle = 1
    $shortcut.Save()
}

function Get-DirSizeKB([string]$path) {
    try {
        $sum = (Get-ChildItem -LiteralPath $path -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
        if ($sum) {
            return [int]($sum / 1024)
        }
    } catch {
    }
    return 0
}

function Register-LumenApp([string]$target) {
    $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lumen"
    New-Item -Path $key -Force | Out-Null
    Set-ItemProperty -Path $key -Name "DisplayName" -Value "Lumen"
    Set-ItemProperty -Path $key -Name "DisplayVersion" -Value $script:version
    Set-ItemProperty -Path $key -Name "Publisher" -Value "Lumen"
    Set-ItemProperty -Path $key -Name "InstallLocation" -Value $target
    Set-ItemProperty -Path $key -Name "DisplayIcon" -Value (Join-Path $target "Lumen.ico")
    Set-ItemProperty -Path $key -Name "UninstallString" -Value "`"$(Join-Path $env:SystemRoot 'System32\wscript.exe')`" `"$(Join-Path $target 'Uninstall.vbs')`""
    Set-ItemProperty -Path $key -Name "QuietUninstallString" -Value "`"$(Join-Path $env:SystemRoot 'System32\wscript.exe')`" `"$(Join-Path $target 'Uninstall.vbs')`""
    Set-ItemProperty -Path $key -Name "InstallDate" -Value (Get-Date -Format "yyyyMMdd")
    New-ItemProperty -Path $key -Name "EstimatedSize" -Value (Get-DirSizeKB $target) -PropertyType DWord -Force | Out-Null
    New-ItemProperty -Path $key -Name "NoModify" -Value 1 -PropertyType DWord -Force | Out-Null
    New-ItemProperty -Path $key -Name "NoRepair" -Value 1 -PropertyType DWord -Force | Out-Null
}

function Install-Lumen([string]$target, [bool]$desktopShortcut, [bool]$startMenuShortcut, [bool]$registerApp) {
    $target = [System.IO.Path]::GetFullPath($target)
    if ($target.TrimEnd('\') -eq $script:source.TrimEnd('\')) {
        throw "Не запускайте установщик из папки, в которую устанавливаете Lumen. Распакуйте архив в другую папку."
    }

    Write-SetupLog ("install start -> " + $target)
    Stop-LumenProcesses $target
    Copy-LumenFiles $target

    $icon = Join-Path $target "Lumen.ico"
    $shortcutArgs = "`"$(Join-Path $target 'Lumen.vbs')`""
    $uninstallArgs = "`"$(Join-Path $target 'Uninstall.vbs')`""

    New-LumenShortcut -path (Join-Path $target "Lumen.lnk") -target $target -arguments $shortcutArgs -coolIcon $icon -workingDirectory $target -description "Lumen"

    if ($desktopShortcut) {
        $desktop = [Environment]::GetFolderPath("Desktop")
        New-LumenShortcut -path (Join-Path $desktop "Lumen.lnk") -target $target -arguments $shortcutArgs -coolIcon $icon -workingDirectory $target -description "Lumen"
    }

    if ($startMenuShortcut) {
        $programs = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
        $folder = Join-Path $programs "Lumen"
        New-LumenShortcut -path (Join-Path $folder "Lumen.lnk") -target $target -arguments $shortcutArgs -coolIcon $icon -workingDirectory $target -description "Lumen"
        New-LumenShortcut -path (Join-Path $folder "Удалить Lumen.lnk") -target $target -arguments $uninstallArgs -coolIcon $icon -workingDirectory $target -description "Удалить Lumen"
        Remove-Item -LiteralPath (Join-Path $programs "Lumen.lnk") -Force -ErrorAction SilentlyContinue
    }

    if ($registerApp) {
        Register-LumenApp $target
    }

    $script:installed = $true
    Write-SetupLog "install complete"
    return $target
}

function Start-Lumen([string]$target) {
    try {
        Start-Process -FilePath (Join-Path $env:SystemRoot "System32\wscript.exe") -ArgumentList "`"$(Join-Path $target 'Lumen.vbs')`"" -WorkingDirectory $target | Out-Null
    } catch {
        Write-SetupLog ("launch failed: " + $_.Exception.Message)
    }
}

function Show-SetupWindow {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [System.Windows.Forms.Application]::EnableVisualStyles()

    $defaultTarget = Get-DefaultInstallDir
    if ($InstallDir) {
        $defaultTarget = $InstallDir
    }

    $form = New-Object System.Windows.Forms.Form
    $form.Text = "Установка Lumen"
    $form.ClientSize = New-Object System.Drawing.Size(540, 420)
    $form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
    $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedSingle
    $form.MaximizeBox = $false
    $form.MinimizeBox = $false
    $form.BackColor = [System.Drawing.Color]::FromArgb(247, 243, 239)
    $form.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $form.Font = New-Object System.Drawing.Font("Segoe UI", 9)

    $iconPath = Join-Path $script:source "Lumen.ico"
    if (Test-Path -LiteralPath $iconPath) {
        try {
            $form.Icon = New-Object System.Drawing.Icon($iconPath)
        } catch {
        }
    }

    $header = New-Object System.Windows.Forms.Panel
    $header.Dock = [System.Windows.Forms.DockStyle]::Top
    $header.Height = 102
    $header.BackColor = [System.Drawing.Color]::FromArgb(236, 228, 242)
    $form.Controls.Add($header)

    $title = New-Object System.Windows.Forms.Label
    $title.Text = "Lumen"
    $title.Font = New-Object System.Drawing.Font("Segoe UI", 25, [System.Drawing.FontStyle]::Bold)
    $title.ForeColor = [System.Drawing.Color]::FromArgb(52, 40, 63)
    $title.SetBounds(24, 14, 300, 44)
    $header.Controls.Add($title)

    $subtitle = New-Object System.Windows.Forms.Label
    $subtitle.Text = "Музыка, которая светится"
    $subtitle.Font = New-Object System.Drawing.Font("Segoe UI", 10)
    $subtitle.ForeColor = [System.Drawing.Color]::FromArgb(92, 76, 104)
    $subtitle.SetBounds(26, 58, 320, 20)
    $header.Controls.Add($subtitle)

    $version = New-Object System.Windows.Forms.Label
    $version.Text = "$($script:version) · Windows"
    $version.Font = New-Object System.Drawing.Font("Segoe UI", 8.5)
    $version.ForeColor = [System.Drawing.Color]::FromArgb(112, 82, 150)
    $version.SetBounds(26, 78, 300, 18)
    $header.Controls.Add($version)

    $label = New-Object System.Windows.Forms.Label
    $label.Text = "Установить в:"
    $label.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $label.BackColor = [System.Drawing.Color]::Transparent
    $label.SetBounds(24, 124, 200, 20)
    $form.Controls.Add($label)

    $script:installBox = New-Object System.Windows.Forms.TextBox
    $script:installBox.Text = $defaultTarget
    $script:installBox.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $script:installBox.BackColor = [System.Drawing.Color]::White
    $script:installBox.SetBounds(24, 146, 400, 25)
    $script:installBox.SelectionStart = $script:installBox.Text.Length
    $script:installBox.SelectionLength = 0
    $form.Controls.Add($script:installBox)

    $browse = New-Object System.Windows.Forms.Button
    $browse.Text = "Обзор…"
    $browse.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $browse.BackColor = [System.Drawing.Color]::FromArgb(235, 229, 240)
    $browse.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $browse.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(205, 194, 216)
    $browse.SetBounds(432, 144, 84, 28)
    $form.Controls.Add($browse)

    $script:desktopCheck = New-Object System.Windows.Forms.CheckBox
    $script:desktopCheck.Text = "Создать ярлык на рабочем столе"
    $script:desktopCheck.Checked = -not $NoDesktopShortcut
    $script:desktopCheck.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $script:desktopCheck.BackColor = [System.Drawing.Color]::Transparent
    $script:desktopCheck.SetBounds(24, 190, 300, 22)
    $form.Controls.Add($script:desktopCheck)

    $script:menuCheck = New-Object System.Windows.Forms.CheckBox
    $script:menuCheck.Text = "Добавить в меню «Пуск»"
    $script:menuCheck.Checked = -not $NoStartMenuShortcut
    $script:menuCheck.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $script:menuCheck.BackColor = [System.Drawing.Color]::Transparent
    $script:menuCheck.SetBounds(24, 216, 300, 22)
    $form.Controls.Add($script:menuCheck)

    $script:launchCheck = New-Object System.Windows.Forms.CheckBox
    $script:launchCheck.Text = "Запустить Lumen после установки"
    $script:launchCheck.Checked = -not $NoLaunch
    $script:launchCheck.ForeColor = [System.Drawing.Color]::FromArgb(45, 38, 51)
    $script:launchCheck.BackColor = [System.Drawing.Color]::Transparent
    $script:launchCheck.SetBounds(24, 242, 300, 22)
    $form.Controls.Add($script:launchCheck)
    $script:registerApp = -not $NoRegistry

    $note = New-Object System.Windows.Forms.Label
    $note.Text = "Установка не требует прав администратора. Приложение появится в списке «Установленные приложения»."
    $note.ForeColor = [System.Drawing.Color]::FromArgb(92, 82, 100)
    $note.BackColor = [System.Drawing.Color]::Transparent
    $note.SetBounds(24, 276, 492, 32)
    $form.Controls.Add($note)

    $script:progress = New-Object System.Windows.Forms.ProgressBar
    $script:progress.SetBounds(24, 320, 492, 8)
    $script:progress.Visible = $false
    $form.Controls.Add($script:progress)

    $script:status = New-Object System.Windows.Forms.Label
    $script:status.Text = "Готово к установке"
    $script:status.ForeColor = [System.Drawing.Color]::FromArgb(92, 82, 100)
    $script:status.BackColor = [System.Drawing.Color]::Transparent
    $script:status.SetBounds(24, 334, 492, 20)
    $form.Controls.Add($script:status)

    $install = New-Object System.Windows.Forms.Button
    $install.Text = "Установить"
    $install.SetBounds(316, 370, 112, 34)
    $install.BackColor = [System.Drawing.Color]::FromArgb(103, 80, 164)
    $install.ForeColor = [System.Drawing.Color]::White
    $install.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $install.FlatAppearance.BorderSize = 0
    $form.Controls.Add($install)

    $cancel = New-Object System.Windows.Forms.Button
    $cancel.Text = "Отмена"
    $cancel.ForeColor = [System.Drawing.Color]::FromArgb(75, 63, 86)
    $cancel.BackColor = [System.Drawing.Color]::FromArgb(235, 229, 240)
    $cancel.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $cancel.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(205, 194, 216)
    $cancel.SetBounds(436, 370, 80, 34)
    $form.Controls.Add($cancel)

    $form.AcceptButton = $install
    $form.CancelButton = $cancel

    $browse.Add_Click({
        $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
        $dialog.Description = "Выберите папку для Lumen"
        $dialog.SelectedPath = $script:installBox.Text
        if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            $script:installBox.Text = $dialog.SelectedPath
        }
    })

    $cancel.Add_Click({ $form.Close() })

    $install.Add_Click({
        try {
            $target = $script:installBox.Text.Trim()
            if ([string]::IsNullOrEmpty($target)) {
                throw "Укажите папку для установки."
            }

            $install.Enabled = $false
            $browse.Enabled = $false
            $cancel.Enabled = $false
            $script:installBox.Enabled = $false
            $script:desktopCheck.Enabled = $false
            $script:menuCheck.Enabled = $false
            $script:launchCheck.Enabled = $false
            $script:progress.Visible = $true
            $script:progress.Style = [System.Windows.Forms.ProgressBarStyle]::Marquee
            $script:status.Text = "Копирование файлов…"
            $form.Refresh()
            [System.Windows.Forms.Application]::DoEvents()

            Install-Lumen -target $target -desktopShortcut $script:desktopCheck.Checked -startMenuShortcut $script:menuCheck.Checked -registerApp $script:registerApp

            $script:progress.Style = [System.Windows.Forms.ProgressBarStyle]::Continuous
            $script:progress.Value = 100
            $script:status.Text = "Готово. Lumen установлен."
            $form.Refresh()
            [System.Windows.Forms.Application]::DoEvents()
            Start-Sleep -Milliseconds 900

            if ($script:launchCheck.Checked) {
                Start-Lumen $target
            }
            $form.Close()
        } catch {
            $script:progress.Visible = $false
            $script:status.Text = "Установка не завершена"
            $install.Enabled = $true
            $browse.Enabled = $true
            $cancel.Enabled = $true
            $script:installBox.Enabled = $true
            $script:desktopCheck.Enabled = $true
            $script:menuCheck.Enabled = $true
            $script:launchCheck.Enabled = $true
            Show-SetupError $_.Exception.Message
        }
    })

    [System.Windows.Forms.Application]::Run($form) | Out-Null
}

try {
    if ($Silent) {
        $target = $InstallDir
        if ([string]::IsNullOrEmpty($target)) {
            $target = Get-DefaultInstallDir
        }
        Install-Lumen -target $target -desktopShortcut (-not $NoDesktopShortcut) -startMenuShortcut (-not $NoStartMenuShortcut) -registerApp (-not $NoRegistry) | Out-Null
        if (-not $NoLaunch) {
            Start-Lumen $target
        }
        Write-Output $target
    } else {
        Show-SetupWindow
    }
} catch {
    Write-SetupLog ("fatal: " + $_.Exception.ToString())
    if (-not $Silent) {
        Show-SetupError $_.Exception.Message
    }
    exit 1
}
