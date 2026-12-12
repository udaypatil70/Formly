param(
  [string]$BaseUrl = "http://localhost:8000",
  [string]$AllowedOrigin = "http://localhost:3000",
  [string]$ExtraOrigin = "https://custom.example"
)

$ErrorActionPreference = "Stop"
$script:Failures = 0

Add-Type -AssemblyName System.Net.Http

function Invoke-CorsRequest {
  param(
    [string]$Method,
    [string]$Path,
    [string]$Origin,
    [string]$RequestMethod,
    [string]$RequestHeaders,
    [string]$Body
  )

  $client = [System.Net.Http.HttpClient]::new()
  $request = [System.Net.Http.HttpRequestMessage]::new(
    [System.Net.Http.HttpMethod]::new($Method),
    "$BaseUrl$Path"
  )

  if ($Origin) {
    [void]$request.Headers.TryAddWithoutValidation("Origin", $Origin)
  }
  if ($RequestMethod) {
    [void]$request.Headers.TryAddWithoutValidation("Access-Control-Request-Method", $RequestMethod)
  }
  if ($RequestHeaders) {
    [void]$request.Headers.TryAddWithoutValidation("Access-Control-Request-Headers", $RequestHeaders)
  }
  if ($Body) {
    $request.Content = [System.Net.Http.StringContent]::new(
      $Body,
      [System.Text.Encoding]::UTF8,
      "application/json"
    )
  }

  $response = $client.SendAsync($request).GetAwaiter().GetResult()
  $headers = @{}
  foreach ($header in $response.Headers) {
    $headers[$header.Key.ToLowerInvariant()] = ($header.Value -join ", ")
  }

  $result = [pscustomobject]@{
    Status  = [int]$response.StatusCode
    Headers = $headers
  }

  $response.Dispose()
  $client.Dispose()
  return $result
}

function Get-Header {
  param($Response, [string]$Name)
  return $Response.Headers[$Name.ToLowerInvariant()]
}

function Contains {
  param([string]$Value, [string]$Needle)
  return [bool]$Value -and $Value.ToLowerInvariant().Contains($Needle)
}

function Expect {
  param([string]$Name, [bool]$Condition)
  if ($Condition) {
    Write-Host "PASS  $Name" -ForegroundColor Green
  } else {
    Write-Host "FAIL  $Name" -ForegroundColor Red
    $script:Failures++
  }
}

$allowedPreflight = Invoke-CorsRequest -Method "OPTIONS" -Path "/trpc/form.list" `
  -Origin $AllowedOrigin -RequestMethod "POST" `
  -RequestHeaders "content-type,authorization,x-formly-visitor"

$allowOrigin = Get-Header $allowedPreflight "access-control-allow-origin"
$allowCredentials = Get-Header $allowedPreflight "access-control-allow-credentials"
$allowMethods = Get-Header $allowedPreflight "access-control-allow-methods"
$allowHeaders = Get-Header $allowedPreflight "access-control-allow-headers"
$maxAge = Get-Header $allowedPreflight "access-control-max-age"
$vary = Get-Header $allowedPreflight "vary"

Expect "allowed preflight returns 200/204" ($allowedPreflight.Status -eq 204 -or $allowedPreflight.Status -eq 200)
Expect "allowed preflight echoes the exact origin" ($allowOrigin -eq $AllowedOrigin)
Expect "allowed preflight allows credentials" ($allowCredentials -eq "true")
Expect "allowed preflight allows POST" (Contains $allowMethods "post")
Expect "allowed preflight allows x-formly-visitor" (Contains $allowHeaders "x-formly-visitor")
Expect "allowed preflight allows authorization" (Contains $allowHeaders "authorization")
Expect "allowed preflight caches for 600 seconds" ($maxAge -eq "600")
Expect "allowed preflight varies on Origin" (Contains $vary "origin")

$disallowedPreflight = Invoke-CorsRequest -Method "OPTIONS" -Path "/trpc/form.list" `
  -Origin "https://evil.example" -RequestMethod "POST" `
  -RequestHeaders "content-type"

Expect "disallowed preflight has no allow-origin" (-not (Get-Header $disallowedPreflight "access-control-allow-origin"))
Expect "disallowed preflight has no allow-credentials" (-not (Get-Header $disallowedPreflight "access-control-allow-credentials"))

$disallowedPost = Invoke-CorsRequest -Method "POST" -Path "/trpc/form.list" `
  -Origin "https://evil.example" -Body "{}"

Expect "disallowed unsafe POST is rejected" ($disallowedPost.Status -eq 403)
Expect "disallowed unsafe POST has no allow-origin" (-not (Get-Header $disallowedPost "access-control-allow-origin"))

$mixedBatch = Invoke-CorsRequest -Method "OPTIONS" `
  -Path "/trpc/public.getFormBySlug,form.list" `
  -Origin $ExtraOrigin -RequestMethod "POST" -RequestHeaders "content-type"

Expect "mixed public/protected batch is protected" (-not (Get-Header $mixedBatch "access-control-allow-origin"))

$publicTrpc = Invoke-CorsRequest -Method "OPTIONS" -Path "/trpc/public.getFormBySlug" `
  -Origin $ExtraOrigin -RequestMethod "GET" -RequestHeaders "x-formly-visitor"

Expect "public tRPC preflight succeeds" ($publicTrpc.Status -eq 204 -or $publicTrpc.Status -eq 200)
Expect "public tRPC preflight allows any origin" ((Get-Header $publicTrpc "access-control-allow-origin") -eq "*")
Expect "public tRPC preflight has no credentials" (-not (Get-Header $publicTrpc "access-control-allow-credentials"))

$publicSubmit = Invoke-CorsRequest -Method "OPTIONS" -Path "/trpc/public.submitResponse,public.saveDraft" `
  -Origin $ExtraOrigin -RequestMethod "POST" -RequestHeaders "content-type,x-formly-visitor"

Expect "public batch preflight allows any origin" ((Get-Header $publicSubmit "access-control-allow-origin") -eq "*")
Expect "public batch preflight has no credentials" (-not (Get-Header $publicSubmit "access-control-allow-credentials"))

$publicUpload = Invoke-CorsRequest -Method "OPTIONS" -Path "/upload" `
  -Origin $ExtraOrigin -RequestMethod "POST" -RequestHeaders "x-formly-visitor"

Expect "upload preflight allows any origin" ((Get-Header $publicUpload "access-control-allow-origin") -eq "*")
Expect "upload preflight has no credentials" (-not (Get-Header $publicUpload "access-control-allow-credentials"))

$publicOrder = Invoke-CorsRequest -Method "OPTIONS" -Path "/api/payments/create-order" `
  -Origin $ExtraOrigin -RequestMethod "POST" -RequestHeaders "content-type"

Expect "public payment order allows any origin" ((Get-Header $publicOrder "access-control-allow-origin") -eq "*")
Expect "public payment order has no credentials" (-not (Get-Header $publicOrder "access-control-allow-credentials"))

$planOrder = Invoke-CorsRequest -Method "OPTIONS" -Path "/api/payments/create-order" `
  -Origin $AllowedOrigin -RequestMethod "POST" -RequestHeaders "content-type"

Expect "plan payment order echoes the allowed origin" ((Get-Header $planOrder "access-control-allow-origin") -eq $AllowedOrigin)
Expect "plan payment order allows credentials" ((Get-Header $planOrder "access-control-allow-credentials") -eq "true")

$webhook = Invoke-CorsRequest -Method "POST" -Path "/api/payments/webhook" -Body "{}"

Expect "webhook is not rejected by CORS or origin enforcement" ($webhook.Status -ne 403)
Expect "webhook has no allow-origin header" (-not (Get-Header $webhook "access-control-allow-origin"))

if ($script:Failures -gt 0) {
  Write-Host "$script:Failures check(s) failed" -ForegroundColor Red
  exit 1
}

Write-Host "All CORS checks passed" -ForegroundColor Green
