$ErrorActionPreference = 'Stop'

$envPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\.env'))
if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
  throw "Create the Nakshatra Stays environment file at $envPath before configuring Gmail."
}

$sender = (Read-Host 'Gmail sending address').Trim()
if ($sender -notmatch '^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$') {
  throw 'Enter the full Gmail or Google Workspace email address.'
}

$secret = Read-Host 'Google App Password' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) -replace '\s', ''
  if ($password -notmatch '^[A-Za-z0-9]{16}$') {
    throw 'Enter the 16-character Google App Password.'
  }

  $gmailSettings = @(
    'SMTP_HOST=smtp.gmail.com'
    'SMTP_PORT=465'
    "SMTP_USER=$sender"
    "SMTP_PASS=$password"
    'SMTP_FROM='
    'BOOKING_ADMIN_EMAIL=same-as-sender'
  )
  $content = [IO.File]::ReadAllText($envPath)
  $preserved = $content -split '\r?\n' | Where-Object {
    $_ -notmatch '^\s*(?:export\s+)?(?:SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASS|SMTP_FROM|BOOKING_ADMIN_EMAIL)\s*='
  }
  $newline = [Environment]::NewLine
  $updated = ($preserved -join $newline).TrimEnd("`r", "`n") + $newline + ($gmailSettings -join $newline) + $newline
  [IO.File]::WriteAllText($envPath, $updated, [Text.UTF8Encoding]::new($false))
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secret.Dispose()
}

Write-Output "Gmail settings saved in $envPath. Restart the Nakshatra Stays API to use them."
