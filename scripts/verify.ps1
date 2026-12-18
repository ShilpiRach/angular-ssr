param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern("^https?://")]
    [string]$BaseUrl
)

$ErrorActionPreference = "Stop"
$base = $BaseUrl.TrimEnd("/")
$baseUri = [Uri]$base
$publicOrigin = $baseUri.GetLeftPart([UriPartial]::Authority)

$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [System.Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(60)

function Send-Request {
    param(
        [string]$Path,
        [string]$Method = "GET",
        [hashtable]$Headers = @{},
        [string]$FormBody
    )

    $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method), "$base$Path")
    foreach ($header in $Headers.GetEnumerator()) {
        [void]$request.Headers.TryAddWithoutValidation($header.Key, [string]$header.Value)
    }
    if ($null -ne $FormBody) {
        $request.Content = [System.Net.Http.StringContent]::new($FormBody, [System.Text.Encoding]::UTF8, "application/x-www-form-urlencoded")
    }

    try {
        $response = $client.SendAsync($request).GetAwaiter().GetResult()
    }
    catch {
        throw "$Method $Path failed: $($_.Exception.Message)"
    }

    $headerValues = @{}
    foreach ($h in $response.Headers) { $headerValues[$h.Key.ToLowerInvariant()] = $h.Value -join "," }
    foreach ($h in $response.Content.Headers) { $headerValues[$h.Key.ToLowerInvariant()] = $h.Value -join "," }

    [pscustomobject]@{
        Status   = [int]$response.StatusCode
        Content  = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        Headers  = $headerValues
        Location = if ($response.Headers.Location) { $response.Headers.Location.OriginalString } else { $null }
    }
}

function Assert-Response {
    param(
        [string]$Path,
        [int]$ExpectedStatus,
        [string[]]$ExpectedContent = @(),
        [string[]]$UnexpectedContent = @(),
        [hashtable]$ExpectedHeaders = @{},
        [string]$Label
    )

    $response = Send-Request -Path $Path
    if ($response.Status -ne $ExpectedStatus) {
        throw "$Path returned $($response.Status); expected $ExpectedStatus. Body: $($response.Content.Substring(0, [Math]::Min(300, $response.Content.Length)))"
    }
    foreach ($text in $ExpectedContent) {
        if (-not $response.Content.Contains($text)) { throw "$Path did not contain expected content: $text" }
    }
    foreach ($text in $UnexpectedContent) {
        if ($response.Content.Contains($text)) { throw "$Path unexpectedly contained: $text" }
    }
    foreach ($header in $ExpectedHeaders.GetEnumerator()) {
        $actual = $response.Headers[$header.Key.ToLowerInvariant()]
        if ($actual -notlike $header.Value) {
            throw "$Path header $($header.Key) was '$actual'; expected '$($header.Value)'."
        }
    }

    $suffix = if ($Label) { " $Label" } else { "" }
    Write-Host "PASS $Path ($ExpectedStatus)$suffix"
    return $response
}

function Get-ElementText {
    param([string]$Html, [string]$Id)
    $match = [regex]::Match($Html, "id=""$Id""[^>]*>([^<]*)<")
    if (-not $match.Success) { throw "Element #$Id not found." }
    return $match.Groups[1].Value
}

try {
    # Home (prerendered) and links
    Assert-Response -Path "/" -ExpectedStatus 200 -ExpectedContent @("Angular is running", 'href="/dynamic"', 'href="/streaming"', 'href="/form"') | Out-Null

    # Request-time SSR (RenderMode.Server)
    $first = Assert-Response -Path "/dynamic" -ExpectedStatus 200 -ExpectedContent @("Dynamic server-rendered page")
    $second = Send-Request -Path "/dynamic"
    if ((Get-ElementText $first.Content "render-id") -eq (Get-ElementText $second.Content "render-id")) {
        throw "/dynamic returned the same render id twice; expected request-time rendering."
    }
    $requestUrl = Get-ElementText $first.Content "request-url"
    if (([Uri]$requestUrl).Authority -ne $baseUri.Authority) {
        throw "/dynamic saw request URL '$requestUrl'; expected host '$($baseUri.Authority)' (public host)."
    }
    Write-Host "PASS /dynamic renders per request; Angular saw public URL $requestUrl"

    # Route parameters and 404s
    Assert-Response -Path "/products/widget-1" -ExpectedStatus 200 -ExpectedContent @("Widget 1") | Out-Null
    Assert-Response -Path "/products/widget-2" -ExpectedStatus 200 -ExpectedContent @("Widget 2") | Out-Null
    Assert-Response -Path "/products/unknown" -ExpectedStatus 404 -ExpectedContent @("Product not found") -Label "RESPONSE_INIT status" | Out-Null
    Assert-Response -Path "/missing-page" -ExpectedStatus 404 -ExpectedContent @("Angular page not found") -Label "wildcard route" | Out-Null

    # Render modes
    $pre1 = Assert-Response -Path "/prerendered" -ExpectedStatus 200 -ExpectedContent @("Prerendered page")
    $pre2 = Send-Request -Path "/prerendered"
    if ((Get-ElementText $pre1.Content "prerendered-at") -ne (Get-ElementText $pre2.Content "prerendered-at")) {
        throw "/prerendered changed between requests; expected build-time HTML."
    }
    Write-Host "PASS /prerendered returns stable build-time HTML (RenderMode.Prerender)"
    Assert-Response -Path "/client-only" -ExpectedStatus 200 -ExpectedContent @("<app-root") -UnexpectedContent @("Client-rendered page") -Label "app shell only (RenderMode.Client)" | Out-Null

    # Hydration and incremental hydration (Angular SSR does not stream HTML)
    Assert-Response -Path "/streaming" -ExpectedStatus 200 -ExpectedContent @(
        "Server-rendered deferred block",
        'ngb="d0"',
        "<!--ngh=d0-->",
        'jsaction="click:',
        'id="timed-placeholder"',
        'id="ng-state"'
    ) -UnexpectedContent @('id="timed-section"') -Label "incremental hydration markers present" | Out-Null

    # Express additions
    Assert-Response -Path "/middleware-check" -ExpectedStatus 200 -ExpectedContent @("Middleware check reached Angular SSR") -ExpectedHeaders @{
        "x-builder-apps-proxy" = "active"
    } | Out-Null
    Assert-Response -Path "/brand/builder.svg" -ExpectedStatus 200 -ExpectedContent @("<svg") -ExpectedHeaders @{ "content-type" = "image/svg+xml*" } | Out-Null
    Assert-Response -Path "/api/health" -ExpectedStatus 200 -ExpectedContent @('"status":"ok"') | Out-Null
    Assert-Response -Path "/api/version" -ExpectedStatus 200 -ExpectedContent @('"app":"angular-ssr"', '"framework":"Angular"') | Out-Null

    $legacy = Send-Request -Path "/legacy"
    if ($legacy.Status -ne 301 -or $legacy.Location -ne "/") {
        throw "/legacy returned $($legacy.Status) -> '$($legacy.Location)'; expected 301 -> '/'."
    }
    Write-Host "PASS /legacy (301 -> /)"

    # Form mutation with Origin check
    Assert-Response -Path "/form" -ExpectedStatus 200 -ExpectedContent @('action="/form"') | Out-Null
    $name = "Verify $(Get-Random -Maximum 100000)"
    $body = "name=$([Uri]::EscapeDataString($name))"
    $post = Send-Request -Path "/form" -Method POST -FormBody $body -Headers @{ Origin = $publicOrigin }
    $expectedLocation = "/form?submitted=$([Uri]::EscapeDataString($name))"
    if ($post.Status -ne 303 -or $post.Location -ne $expectedLocation) {
        throw "Same-origin POST /form returned $($post.Status) -> '$($post.Location)'; expected 303 -> '$expectedLocation'. Body: $($post.Content)"
    }
    Assert-Response -Path $expectedLocation -ExpectedStatus 200 -ExpectedContent @("Form received: $name") | Out-Null
    Write-Host "PASS POST /form with Origin $publicOrigin (303 -> result page)"
    $evil = Send-Request -Path "/form" -Method POST -FormBody $body -Headers @{ Origin = "https://evil.example" }
    if ($evil.Status -ne 403) {
        throw "Cross-origin POST /form returned $($evil.Status); expected 403."
    }
    Write-Host "PASS POST /form with Origin https://evil.example rejected (403)"

    # Streaming API timing
    $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Get, "$base/api/stream")
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $response = $client.SendAsync($request, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
    if ([int]$response.StatusCode -ne 200) { throw "/api/stream returned $([int]$response.StatusCode)." }
    $stream = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
    $buffer = [byte[]]::new(4096)
    $firstByteMs = $null
    $text = ""
    while (($read = $stream.ReadAsync($buffer, 0, $buffer.Length).GetAwaiter().GetResult()) -gt 0) {
        if ($null -eq $firstByteMs) { $firstByteMs = $watch.ElapsedMilliseconds }
        $text += [System.Text.Encoding]::UTF8.GetString($buffer, 0, $read)
    }
    $totalMs = $watch.ElapsedMilliseconds
    $chunks = ($text.Trim() -split "`n").Count
    if ($chunks -ne 5) { throw "/api/stream returned $chunks lines; expected 5." }
    if (($totalMs - $firstByteMs) -lt 1000) {
        throw "/api/stream appears buffered: first bytes at ${firstByteMs} ms, complete at ${totalMs} ms."
    }
    Write-Host "PASS /api/stream streamed (first bytes ${firstByteMs} ms, complete ${totalMs} ms)"

    Write-Host "All Angular SSR checks passed."
}
finally {
    $client.Dispose()
    $handler.Dispose()
}
