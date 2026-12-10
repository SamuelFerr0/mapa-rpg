$ErrorActionPreference = 'Stop'

$baseModel = 'qwen2.5:7b'
$customModel = 'forja-mestre'
$projectRoot = $PSScriptRoot
$modelfile = Join-Path $projectRoot 'ollama\Modelfile'
$proxyDirectory = Join-Path $projectRoot 'ollama-proxy'

Write-Host '=== Forja de Mapas - configuracao do Mestre IA ===' -ForegroundColor Cyan

if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host ''
  Write-Host 'Ollama nao foi encontrado neste computador.' -ForegroundColor Yellow
  Write-Host 'Instale com: winget install Ollama.Ollama'
  Write-Host 'Abra o Ollama, feche e reabra o terminal e execute npm run solo:setup novamente.'
  exit 1
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'Node.js/npm nao foi encontrado. Instale o Node.js antes de continuar.'
}

Write-Host ''
Write-Host "Baixando o modelo recomendado ($baseModel, aproximadamente 4,7 GB)..." -ForegroundColor Cyan
& ollama pull $baseModel
if ($LASTEXITCODE -ne 0) {
  throw 'Nao foi possivel baixar o modelo. Abra o Ollama ou execute ollama serve e tente novamente.'
}

Write-Host ''
Write-Host "Criando o modelo personalizado $customModel..." -ForegroundColor Cyan
& ollama create $customModel -f $modelfile
if ($LASTEXITCODE -ne 0) {
  throw 'Nao foi possivel criar o modelo personalizado.'
}

Write-Host ''
Write-Host 'Instalando as dependencias do proxy local...' -ForegroundColor Cyan
& npm install --prefix $proxyDirectory
if ($LASTEXITCODE -ne 0) {
  throw 'Nao foi possivel instalar as dependencias do proxy.'
}

Write-Host ''
Write-Host '=== Configuracao concluida ===' -ForegroundColor Green
Write-Host '1. Mantenha o Ollama aberto (ou execute ollama serve em um terminal).'
Write-Host '2. Em outro terminal, na raiz do projeto, execute: npm run solo:proxy'
Write-Host '3. Abra o modo solo no site e selecione Forja Mestre (recomendado).'
Write-Host '4. Se o site estiver em outro dispositivo, configure a URL do proxy nesse dispositivo.'
