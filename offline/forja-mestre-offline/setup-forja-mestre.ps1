$ErrorActionPreference = 'Stop'
$baseModel = 'qwen2.5:7b'
$customModel = 'forja-mestre'
$packageRoot = $PSScriptRoot
$modelfile = Join-Path $packageRoot 'Modelfile'
$proxyDirectory = Join-Path $packageRoot 'proxy'

Write-Host '=== Forja Mestre Offline - instalacao ===' -ForegroundColor Cyan

if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host 'Ollama nao foi encontrado. Instale em https://ollama.com/download ou execute:' -ForegroundColor Yellow
  Write-Host 'winget install Ollama.Ollama'
  Write-Host 'Depois abra o Ollama e execute este instalador novamente.'
  exit 1
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'Node.js/npm nao foi encontrado. Instale o Node.js antes de continuar.'
}

Write-Host "Baixando $baseModel (aproximadamente 4,7 GB). Isso so e necessario na primeira vez..." -ForegroundColor Cyan
& ollama pull $baseModel
if ($LASTEXITCODE -ne 0) { throw 'Falha ao baixar o modelo. Abra o Ollama ou execute ollama serve.' }

Write-Host "Criando $customModel..." -ForegroundColor Cyan
& ollama create $customModel -f $modelfile
if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o modelo personalizado.' }

Write-Host 'Instalando o proxy e o aplicativo offline...' -ForegroundColor Cyan
& npm install --prefix $proxyDirectory
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar as dependencias do proxy.' }

Write-Host ''
Write-Host 'Instalacao concluida. Para jogar, execute:' -ForegroundColor Green
Write-Host 'powershell -ExecutionPolicy Bypass -File .\start-forja-mestre.ps1'
Write-Host 'Depois abra http://localhost:3001/solo'
Write-Host 'Depois da instalacao, o jogo e a IA funcionam sem internet.'
