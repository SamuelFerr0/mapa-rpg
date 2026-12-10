$ErrorActionPreference = 'Stop'
$proxyDirectory = Join-Path $PSScriptRoot 'proxy'

if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host 'Ollama nao foi encontrado. Execute setup-forja-mestre.ps1 primeiro.' -ForegroundColor Yellow
  exit 1
}
if (-not (Test-Path (Join-Path $proxyDirectory 'node_modules'))) {
  Write-Host 'Dependencias nao encontradas. Execute setup-forja-mestre.ps1 primeiro.' -ForegroundColor Yellow
  exit 1
}

try {
  Invoke-RestMethod -Uri 'http://localhost:11434/api/tags' -TimeoutSec 2 | Out-Null
} catch {
  Write-Host 'Iniciando o Ollama...' -ForegroundColor Cyan
  Start-Process -FilePath 'ollama' -ArgumentList 'serve'
  Start-Sleep -Seconds 3
}

Write-Host ''
Write-Host 'Forja Mestre Offline em: http://localhost:3001/solo' -ForegroundColor Green
Write-Host 'Mantenha esta janela aberta enquanto jogar. Pressione Ctrl+C para encerrar.'
Write-Host 'O site online tambem pode usar este proxy em http://localhost:3001.'
& npm start --prefix $proxyDirectory
