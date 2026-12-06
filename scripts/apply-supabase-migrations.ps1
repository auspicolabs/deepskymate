#Requires -Version 5.1
<#
.SYNOPSIS
  Apply Phase 0 Supabase SQL migrations via psql.
  Requires DATABASE_URL (Postgres connection string) or SUPABASE_DB_PASSWORD.
#>
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$sqlPath = Join-Path $repoRoot "supabase\migrations\_apply_all_phase0.sql"
if (-not (Test-Path $sqlPath)) {
  throw "Missing $sqlPath — regenerate by concatenating migrations or pull latest."
}

$dbUrl = $env:DATABASE_URL
if (-not $dbUrl -and $env:SUPABASE_DB_PASSWORD) {
  $pwd = [uri]::EscapeDataString($env:SUPABASE_DB_PASSWORD)
  $dbUrl = "postgresql://postgres:$pwd@db.oaghukhnnwrakwcxksoh.supabase.co:5432/postgres"
}

if (-not $dbUrl) {
  Write-Host @"
Set one of:
  `$env:DATABASE_URL = 'postgresql://postgres:PASSWORD@db.oaghukhnnwrakwcxksoh.supabase.co:5432/postgres'
  `$env:SUPABASE_DB_PASSWORD = 'your-database-password'

Or paste supabase/migrations/_apply_all_phase0.sql into the Supabase SQL Editor and Run.
"@
  exit 1
}

$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
  throw "psql not found. Install PostgreSQL client tools, or run the SQL file in the Supabase dashboard."
}

& psql $dbUrl -v ON_ERROR_STOP=1 -f $sqlPath
Write-Host "Migrations applied."
