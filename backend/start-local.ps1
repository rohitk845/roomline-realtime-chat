$ErrorActionPreference = "Stop"
# For local use only. No key is printed or written to disk.
$original = $env:JWT_SECRET
Push-Location $PSScriptRoot
try {
    if (-not $original) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $env:JWT_SECRET = [Convert]::ToBase64String($bytes)
    }
    & .\mvnw.cmd spring-boot:run
    if ($LASTEXITCODE -ne 0) { throw "Spring Boot exited with code $LASTEXITCODE" }
} finally {
    $env:JWT_SECRET = $original
    Pop-Location
}
