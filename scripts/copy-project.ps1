[CmdletBinding(SupportsShouldProcess = $true)]
param(
  [Parameter(Mandatory = $true)]
  [string]$Destination,

  [switch]$IncludeEnv
)

$ErrorActionPreference = "Stop"

$sourceRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$destRoot = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)

$normalizedSource = $sourceRoot.TrimEnd('\', '/') + '\'
$normalizedDest = $destRoot.TrimEnd('\', '/') + '\'

if ($normalizedDest.StartsWith($normalizedSource, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Destination tidak boleh sama dengan atau berada di dalam folder sumber ($sourceRoot)."
}

$excludeDirs = @(
  "node_modules",
  ".next",
  (Join-Path $sourceRoot ".vercel"),
  (Join-Path $sourceRoot "coverage"),
  (Join-Path $sourceRoot "out"),
  (Join-Path $sourceRoot "build")
)
$excludeFiles = @("*.tsbuildinfo")
if (-not $IncludeEnv) {
  $excludeFiles += ".env*"
}

$robocopyArgs = @(
  $sourceRoot,
  $destRoot,
  "/E",
  "/XD"
) + $excludeDirs + @(
  "/XF"
) + $excludeFiles

if ($PSCmdlet.ShouldProcess($destRoot, "Copy proyek VibeKit tanpa node_modules dan cache build")) {
  & robocopy @robocopyArgs
  $rc = $LASTEXITCODE
  if ($rc -ge 8) {
    throw "robocopy gagal dengan exit code $rc."
  }

  if (-not $IncludeEnv) {
    $envExample = Join-Path $sourceRoot ".env.example"
    if (Test-Path $envExample) {
      Copy-Item -Path $envExample -Destination (Join-Path $destRoot ".env.example") -Force
    }
  }

  Write-Host ""
  Write-Host "Proyek berhasil disalin ke: $destRoot" -ForegroundColor Green
  Write-Host "Langkah berikutnya:" -ForegroundColor Cyan
  Write-Host "  cd `"$destRoot`""
  if (-not $IncludeEnv) {
    Write-Host "  Copy-Item `"$sourceRoot\.env.local`" `"$destRoot\.env.local`"   # jika dibutuhkan"
  }
  Write-Host "  pnpm install --prefer-offline"
  Write-Host "  pnpm dev"
}
