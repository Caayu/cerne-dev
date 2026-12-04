# Restores Visual Studio 2026 Community with the C++ workloads. Run AFTER restarting the computer,
# with the Visual Studio Installer closed. Asks for UAC. Never restarts the computer by itself.
# The old, unregistered folder is renamed to "Community.sem-registro" and kept, never deleted.
param([switch]$Relaunched)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
# O enum funciona em qualquer idioma; o nome do grupo ('Administrators') nao existe no Windows em portugues.
$principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    # Relanca no maximo uma vez.
    if ($Relaunched) { Write-Host 'Sem privilegio de administrador. Nada foi executado.'; return }
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoExit -NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Relaunched"
    return
}

$installerDir = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer"
$bootstrapper = Join-Path $here 'vs_Community-18.12.1.exe'
$vs26 = 'C:\Program Files\Microsoft Visual Studio\18\Community'
$old = "$vs26.sem-registro"

# Com o VS 2026 ja registrado nao ha o que restaurar; sem esta saida, a instalacao boa seria renomeada.
$registered = & "$installerDir\vswhere.exe" -all -prerelease -products * -property installationPath
if ($registered -contains $vs26) { Write-Host "O Visual Studio 2026 ja esta registrado em $vs26. Nada foi alterado."; return }
if (Get-Process setup, devenv -ErrorAction SilentlyContinue) { Write-Host 'Feche o Visual Studio e o Visual Studio Installer e rode de novo.'; return }
if (-not (Test-Path $bootstrapper)) { Write-Host "Instalador ausente: $bootstrapper (baixe com winget show Microsoft.VisualStudio.Community)."; return }
if ((Get-AuthenticodeSignature $bootstrapper).Status -ne 'Valid') { Write-Host 'Assinatura do instalador invalida. Nada foi executado.'; return }
if (Test-Path $old) { Write-Host "Ja existe: $old. Verifique antes de continuar."; return }

$renamed = $false
if (Test-Path $vs26) { Rename-Item -LiteralPath $vs26 -NewName (Split-Path $old -Leaf); $renamed = $true; Write-Host "Pasta antiga preservada em $old" }

# IDs conferidos no catalogo oficial 18.12.1.
$add = @(
    'Microsoft.VisualStudio.Workload.NativeDesktop;includeRecommended',
    'Microsoft.VisualStudio.Workload.NativeGame;includeRecommended',
    'Microsoft.VisualStudio.Component.VC.14.50.18.0.x86.x64',
    'Microsoft.VisualStudio.Component.VC.Llvm.Clang',
    'Microsoft.VisualStudio.Component.VC.Llvm.ClangToolset',
    'Microsoft.VisualStudio.Component.Unreal.TestAdapter'
)
$arguments = '--installPath "{0}"' -f $vs26
foreach ($id in $add) { $arguments += ' --add "{0}"' -f $id }
$arguments += ' --passive --norestart --wait'

$p = Start-Process -FilePath $bootstrapper -ArgumentList $arguments -WorkingDirectory $here -Wait -PassThru
Write-Host "Codigo de saida do instalador: $($p.ExitCode) (0 = ok; 3010 = ok, reinicie; 1618 = outra instalacao em andamento)"

if ($p.ExitCode -eq 0 -or $p.ExitCode -eq 3010) {
    $export = 'export --installPath "{0}" --config "{1}\vs2026.vsconfig" --passive' -f $vs26, $here
    Start-Process -FilePath "$installerDir\setup.exe" -ArgumentList $export -WorkingDirectory $here -Wait
} elseif ($renamed -and -not (Test-Path $vs26)) {
    Rename-Item -LiteralPath $old -NewName (Split-Path $vs26 -Leaf)
    Write-Host 'Instalacao falhou sem criar a pasta; o nome da pasta antiga foi restaurado.'
}
& "$installerDir\vswhere.exe" -all -products * -property displayName
