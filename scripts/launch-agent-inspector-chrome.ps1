# Launch the Agent Inspector Chrome profile on D: with Chrome's normal settings.
param([switch]$Check)

$ErrorActionPreference = 'Stop'
$profileRoot = 'D:\AgentInspectorDeviceLab\chrome-profile'
$labUrl = 'http://127.0.0.1:5173/#fulfilment'

$installRoots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)
$chrome = $installRoots |
    Where-Object { $_ } |
    ForEach-Object { Join-Path $_ 'Google\Chrome\Application\chrome.exe' } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
    Select-Object -First 1
if (-not $chrome) { throw 'Installed Google Chrome was not found in its standard Windows locations.' }
if (-not (Test-Path -LiteralPath 'D:\' -PathType Container)) { throw 'The D: volume is unavailable.' }

# Keep the designated directory on D: even if a path was replaced with a junction.
$profileParent = Split-Path -Parent $profileRoot
foreach ($directory in @($profileParent, $profileRoot)) {
    if (-not (Test-Path -LiteralPath $directory)) { New-Item -Path $directory -ItemType Directory | Out-Null }
    $item = Get-Item -LiteralPath $directory -Force
    if (-not $item.PSIsContainer -or $item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'The Agent Inspector location must be a real directory on D:.'
    }
}

if ($Check) {
    [pscustomobject]@{ Chrome = $chrome; Version = (Get-Item -LiteralPath $chrome).VersionInfo.ProductVersion; ProfileRoot = $profileRoot; Lab = $labUrl }
    return
}

$profileFlag = '--user-data-dir="{0}"' -f $profileRoot
Start-Process -FilePath $chrome -ArgumentList @($profileFlag, '--new-window', $labUrl)
