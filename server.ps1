param(
    [int]$Port = 8080,
    [string]$BindHost = "0.0.0.0"
)

$ErrorActionPreference = "Stop"

$script:RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:PublicDir = Join-Path $script:RootDir "public"

# In-memory server state (shared across all connected clients)
$script:NextProductId = 4
$script:NextSaleId = 1

$script:Products = [System.Collections.ArrayList]@(
    [PSCustomObject]@{ id = 1; name = "세바쿠 오리지널"; price = 3000; emoji = "🍪" },
    [PSCustomObject]@{ id = 2; name = "세바쿠 다크초코"; price = 3500; emoji = "🍫" },
    [PSCustomObject]@{ id = 3; name = "세바쿠 말차화이트"; price = 3800; emoji = "🍵" }
)

$script:Sales = [System.Collections.ArrayList]@()

function Get-MimeType([string]$Path) {
    switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
        ".html" { return "text/html; charset=utf-8" }
        ".css"  { return "text/css; charset=utf-8" }
        ".js"   { return "application/javascript; charset=utf-8" }
        ".json" { return "application/json; charset=utf-8" }
        default { return "application/octet-stream" }
    }
}

function Send-HttpResponse {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [int]$StatusCode,
        [string]$StatusText,
        [string]$ContentType,
        [byte[]]$BodyBytes,
        [bool]$NoStore = $false
    )

    $cacheHeader = if ($NoStore) { "Cache-Control: no-store`r`n" } else { "Cache-Control: no-cache`r`n" }
    $headerText = "HTTP/1.1 $StatusCode $StatusText`r`n" +
                  "Content-Type: $ContentType`r`n" +
                  "Content-Length: $($BodyBytes.Length)`r`n" +
                  $cacheHeader +
                  "Connection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($BodyBytes.Length -gt 0) {
        $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
    }
    $Stream.Flush()
}

function Send-Json {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [int]$StatusCode,
        [string]$StatusText,
        $Data
    )
    $json = ConvertTo-Json -InputObject $Data -Depth 10
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    Send-HttpResponse -Stream $Stream -StatusCode $StatusCode -StatusText $StatusText -ContentType "application/json; charset=utf-8" -BodyBytes $bytes -NoStore $true
}

function Send-File {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [string]$RelativePath
    )
    $fullPath = Join-Path $script:PublicDir $RelativePath
    if (-not (Test-Path $fullPath)) {
        $msg = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
        Send-HttpResponse -Stream $Stream -StatusCode 404 -StatusText "Not Found" -ContentType "text/plain; charset=utf-8" -BodyBytes $msg
        return
    }
    $bytes = [System.IO.File]::ReadAllBytes($fullPath)
    $mime = Get-MimeType $fullPath
    Send-HttpResponse -Stream $Stream -StatusCode 200 -StatusText "OK" -ContentType $mime -BodyBytes $bytes
}

function Read-HttpRequest {
    param([System.Net.Sockets.NetworkStream]$Stream)

    $buffer = New-Object byte[] 4096
    $mem = New-Object System.IO.MemoryStream
    $headerEndIndex = -1

    while ($headerEndIndex -lt 0) {
        $read = $Stream.Read($buffer, 0, $buffer.Length)
        if ($read -le 0) { break }
        $mem.Write($buffer, 0, $read)

        $arr = $mem.ToArray()
        for ($i = 0; $i -le ($arr.Length - 4); $i++) {
            if ($arr[$i] -eq 13 -and $arr[$i+1] -eq 10 -and $arr[$i+2] -eq 13 -and $arr[$i+3] -eq 10) {
                $headerEndIndex = $i
                break
            }
        }
        if ($mem.Length -gt 65536) { break }
    }

    if ($headerEndIndex -lt 0) { return $null }

    $allBytes = $mem.ToArray()
    $headerStr = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEndIndex)
    $lines = $headerStr -split "`r`n"
    if ($lines.Count -lt 1) { return $null }

    $requestLineParts = $lines[0] -split " "
    if ($requestLineParts.Count -lt 2) { return $null }

    $method = $requestLineParts[0].ToUpperInvariant()
    $rawUrl = $requestLineParts[1]
    $path = ($rawUrl -split "\?")[0]

    $contentLength = 0
    foreach ($line in $lines[1..($lines.Count - 1)]) {
        if ($line -match "^Content-Length:\s*(\d+)") {
            $contentLength = [int]$Matches[1]
        }
    }

    $bodyStart = $headerEndIndex + 4
    $alreadyReadBody = $allBytes.Length - $bodyStart
    $bodyStream = New-Object System.IO.MemoryStream
    if ($alreadyReadBody -gt 0) {
        $take = [Math]::Min($alreadyReadBody, $contentLength)
        $bodyStream.Write($allBytes, $bodyStart, $take)
    }

    while ($bodyStream.Length -lt $contentLength) {
        $remaining = $contentLength - [int]$bodyStream.Length
        $toRead = [Math]::Min($buffer.Length, $remaining)
        $read = $Stream.Read($buffer, 0, $toRead)
        if ($read -le 0) { break }
        $bodyStream.Write($buffer, 0, $read)
    }

    $bodyText = ""
    if ($bodyStream.Length -gt 0) {
        $bodyText = [System.Text.Encoding]::UTF8.GetString($bodyStream.ToArray())
    }

    return [PSCustomObject]@{
        Method = $method
        Path   = $path
        Body   = $bodyText
    }
}

function Get-TodaySalesSummary {
    $todayKey = (Get-Date).ToString("yyyy-MM-dd")
    $todayTotal = 0
    $itemCountsMap = @{}

    foreach ($sale in $script:Sales) {
        if ($sale.dateKey -eq $todayKey) {
            $todayTotal += [int]$sale.total
            foreach ($item in $sale.items) {
                $key = $item.name
                if (-not $itemCountsMap.ContainsKey($key)) {
                    $itemCountsMap[$key] = [PSCustomObject]@{
                        name  = $item.name
                        emoji = $item.emoji
                        qty   = 0
                    }
                }
                $itemCountsMap[$key].qty += [int]$item.qty
            }
        }
    }

    $itemCounts = @($itemCountsMap.Values | Sort-Object -Property qty -Descending)
    $recordsDesc = @()
    for ($i = $script:Sales.Count - 1; $i -ge 0; $i--) {
        $recordsDesc += $script:Sales[$i]
    }

    return [PSCustomObject]@{
        todayKey   = $todayKey
        todayTotal = $todayTotal
        itemCounts = $itemCounts
        records    = $recordsDesc
    }
}

function Handle-Request {
    param([System.Net.Sockets.TcpClient]$Client)

    try {
        $Client.ReceiveTimeout = 10000
        $Client.SendTimeout = 10000
        $stream = $Client.GetStream()
        $req = Read-HttpRequest -Stream $stream
        if ($null -eq $req) { return }

        $method = $req.Method
        $path = $req.Path

        # Static routes (exact 3 pages + CSS/JS)
        if ($method -eq "GET" -and $path -eq "/") {
            Send-File -Stream $stream -RelativePath "index.html"; return
        }
        if ($method -eq "GET" -and $path -eq "/records") {
            Send-File -Stream $stream -RelativePath "records.html"; return
        }
        if ($method -eq "GET" -and $path -eq "/products") {
            Send-File -Stream $stream -RelativePath "products.html"; return
        }
        if ($method -eq "GET" -and $path -eq "/styles.css") {
            Send-File -Stream $stream -RelativePath "styles.css"; return
        }
        if ($method -eq "GET" -and $path -eq "/app.js") {
            Send-File -Stream $stream -RelativePath "app.js"; return
        }

        # API: Products
        if ($method -eq "GET" -and $path -eq "/api/products") {
            Send-Json -Stream $stream -StatusCode 200 -StatusText "OK" -Data ([PSCustomObject]@{
                products = @($script:Products)
            })
            return
        }

        if ($method -eq "POST" -and $path -eq "/api/products") {
            $payload = $req.Body | ConvertFrom-Json
            $name = if ($null -ne $payload.name) { $payload.name.ToString().Trim() } else { "" }
            $emoji = if ($null -ne $payload.emoji -and $payload.emoji.ToString().Trim() -ne "") { $payload.emoji.ToString().Trim() } else { "🍪" }
            $price = 0
            $validPrice = [int]::TryParse($payload.price.ToString(), [ref]$price)

            if ([string]::IsNullOrWhiteSpace($name) -or -not $validPrice -or $price -lt 0) {
                Send-Json -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Data ([PSCustomObject]@{ error = "상품 이름과 0원 이상의 가격을 입력해 주세요." })
                return
            }

            $newProduct = [PSCustomObject]@{
                id    = $script:NextProductId
                name  = $name
                price = $price
                emoji = $emoji
            }
            $script:NextProductId++
            [void]$script:Products.Add($newProduct)

            Send-Json -Stream $stream -StatusCode 201 -StatusText "Created" -Data ([PSCustomObject]@{ product = $newProduct })
            return
        }

        if ($path -match "^/api/products/(\d+)$") {
            $targetId = [int]$Matches[1]
            $foundIndex = -1
            for ($i = 0; $i -lt $script:Products.Count; $i++) {
                if ($script:Products[$i].id -eq $targetId) {
                    $foundIndex = $i
                    break
                }
            }

            if ($foundIndex -lt 0) {
                Send-Json -Stream $stream -StatusCode 404 -StatusText "Not Found" -Data ([PSCustomObject]@{ error = "상품을 찾을 수 없습니다." })
                return
            }

            if ($method -eq "PUT") {
                $payload = $req.Body | ConvertFrom-Json
                $name = if ($null -ne $payload.name) { $payload.name.ToString().Trim() } else { "" }
                $emoji = if ($null -ne $payload.emoji -and $payload.emoji.ToString().Trim() -ne "") { $payload.emoji.ToString().Trim() } else { $script:Products[$foundIndex].emoji }
                $price = 0
                $validPrice = [int]::TryParse($payload.price.ToString(), [ref]$price)

                if ([string]::IsNullOrWhiteSpace($name) -or -not $validPrice -or $price -lt 0) {
                    Send-Json -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Data ([PSCustomObject]@{ error = "상품 이름과 0원 이상의 가격을 입력해 주세요." })
                    return
                }

                $script:Products[$foundIndex].name = $name
                $script:Products[$foundIndex].price = $price
                $script:Products[$foundIndex].emoji = $emoji

                Send-Json -Stream $stream -StatusCode 200 -StatusText "OK" -Data ([PSCustomObject]@{ product = $script:Products[$foundIndex] })
                return
            }

            if ($method -eq "DELETE") {
                $script:Products.RemoveAt($foundIndex)
                Send-Json -Stream $stream -StatusCode 200 -StatusText "OK" -Data ([PSCustomObject]@{ deletedId = $targetId })
                return
            }
        }

        # API: Sales
        if ($method -eq "GET" -and $path -eq "/api/sales") {
            $summary = Get-TodaySalesSummary
            Send-Json -Stream $stream -StatusCode 200 -StatusText "OK" -Data $summary
            return
        }

        if ($method -eq "POST" -and $path -eq "/api/sales") {
            $payload = $req.Body | ConvertFrom-Json
            if ($null -eq $payload.items -or @($payload.items).Count -eq 0) {
                Send-Json -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Data ([PSCustomObject]@{ error = "장바구니가 비어 있습니다." })
                return
            }

            $saleItems = @()
            $total = 0

            foreach ($reqItem in @($payload.items)) {
                $productId = [int]$reqItem.productId
                $qty = [int]$reqItem.qty
                if ($qty -le 0) { continue }

                $product = $null
                foreach ($p in $script:Products) {
                    if ($p.id -eq $productId) { $product = $p; break }
                }
                if ($null -eq $product) {
                    Send-Json -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Data ([PSCustomObject]@{ error = "존재하지 않는 상품이 포함되어 있습니다." })
                    return
                }

                $subtotal = [int]$product.price * $qty
                $total += $subtotal
                $saleItems += [PSCustomObject]@{
                    productId = $product.id
                    name      = $product.name
                    emoji     = $product.emoji
                    price     = [int]$product.price
                    qty       = $qty
                    subtotal  = $subtotal
                }
            }

            if ($saleItems.Count -eq 0) {
                Send-Json -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Data ([PSCustomObject]@{ error = "유효한 수량의 상품이 없습니다." })
                return
            }

            $now = Get-Date
            $saleRecord = [PSCustomObject]@{
                id        = $script:NextSaleId
                timeText  = $now.ToString("HH:mm:ss")
                dateKey   = $now.ToString("yyyy-MM-dd")
                items     = $saleItems
                total     = $total
            }
            $script:NextSaleId++
            [void]$script:Sales.Add($saleRecord)

            Send-Json -Stream $stream -StatusCode 201 -StatusText "Created" -Data ([PSCustomObject]@{ sale = $saleRecord })
            return
        }

        $notFound = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
        Send-HttpResponse -Stream $stream -StatusCode 404 -StatusText "Not Found" -ContentType "text/plain; charset=utf-8" -BodyBytes $notFound
    }
    catch {
        try {
            $errJson = ConvertTo-Json -InputObject ([PSCustomObject]@{ error = $_.Exception.Message })
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes($errJson)
            Send-HttpResponse -Stream $Client.GetStream() -StatusCode 500 -StatusText "Internal Server Error" -ContentType "application/json; charset=utf-8" -BodyBytes $errBytes -NoStore $true
        } catch {}
    }
    finally {
        $Client.Close()
    }
}

$ipAddress = if ($BindHost -eq "0.0.0.0") { [System.Net.IPAddress]::Any } else { [System.Net.IPAddress]::Parse($BindHost) }
$listener = [System.Net.Sockets.TcpListener]::new($ipAddress, $Port)
$listener.Start()

Write-Host "Sebaku POS server running at http://localhost:$Port"

try {
    while ($true) {
        if (-not $listener.Pending()) {
            Start-Sleep -Milliseconds 30
            continue
        }
        $client = $listener.AcceptTcpClient()
        Handle-Request -Client $client
    }
}
finally {
    $listener.Stop()
}
