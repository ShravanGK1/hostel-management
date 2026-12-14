$ErrorActionPreference = 'Stop'
$envPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\.env'))
if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
  throw "The local database configuration is missing at $envPath."
}

$secret = Read-Host 'Atlas connection string with the database password' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $uri = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer).Trim()
  if ($uri -notmatch '^(?<host>mongodb\+srv://[^\s/]+@[^\s/@]+\.mongodb\.net)(?:/[^?\s#]*)?(?<options>\?[^\s#]*)?$' -or $uri -match '[<>"'']') {
    throw 'Enter the full Atlas Drivers connection string with any password placeholder replaced.'
  }
  $target = $Matches['host'] + '/nakshatra_stays' + $Matches['options']
  $content = [IO.File]::ReadAllText($envPath)
  $preserved = $content -split '\r?\n' | Where-Object {
    $_ -notmatch '^\s*(?:export\s+)?ATLAS_MONGODB_URI\s*='
  }
  $newline = [Environment]::NewLine
  $updated = ($preserved -join $newline).TrimEnd("`r", "`n") + $newline + ('ATLAS_MONGODB_URI="' + $target + '"') + $newline
  [IO.File]::WriteAllText($envPath, $updated, [Text.UTF8Encoding]::new($false))
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secret.Dispose()
}

Write-Output "Atlas target saved in $envPath. The API still uses its existing database."
