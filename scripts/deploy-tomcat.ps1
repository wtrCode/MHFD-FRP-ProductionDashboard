param([Parameter(Mandatory=$true)][string]$TomcatHome, [string]$ContextName="atlas")
$ErrorActionPreference = "Stop"
# Restrict the context name before using it as a directory under Tomcat's webapps.
if ($ContextName -notmatch '^[a-zA-Z0-9_-]+$') { throw "ContextName must use letters, numbers, underscores or hyphens." }
if (!(Test-Path (Join-Path $TomcatHome "webapps"))) { throw "Tomcat webapps directory not found." }
$source = Split-Path $PSScriptRoot -Parent
$destination = Join-Path (Join-Path $TomcatHome "webapps") $ContextName
New-Item -ItemType Directory -Force -Path $destination | Out-Null
# Deploy only browser assets; tests and repository documentation remain outside the web root.
Copy-Item (Join-Path $source "index.html") $destination -Force
Copy-Item (Join-Path $source "app") $destination -Recurse -Force
Write-Host "Application copied to $destination"
Write-Host "Open http://localhost:8080/$ContextName/ for local testing. Configure HTTPS before Portal use."
