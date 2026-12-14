param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".ico"  = "image/x-icon"
}

$Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$Listener.Start()

$Url = "http://localhost:$Port"
Write-Host ""
Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  DuoScreen rodando em: $Url" -ForegroundColor Green
Write-Host "  Pressione Ctrl+C para encerrar o servidor." -ForegroundColor Gray
Write-Host "====================================================" -ForegroundColor Cyan
Write-Host ""

if (-not $NoBrowser) {
  Start-Process $Url
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Stream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $RequestLine = $Reader.ReadLine()

      while ($true) {
        $HeaderLine = $Reader.ReadLine()
        if ([string]::IsNullOrEmpty($HeaderLine)) { break }
      }

      if (-not [string]::IsNullOrEmpty($RequestLine)) {
        $Parts = $RequestLine.Split(" ")
        $RawPath = if ($Parts.Length -ge 2) { $Parts[1] } else { "/" }
        $CleanPath = ($RawPath -split "\?")[0]
        $CleanPath = [System.Uri]::UnescapeDataString($CleanPath)
        if ($CleanPath -eq "/" -or [string]::IsNullOrWhiteSpace($CleanPath)) {
          $CleanPath = "/index.html"
        }

        $RelativePath = $CleanPath.TrimStart("/").Replace("/", "\")
        $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelativePath))

        if ($FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $FullPath -PathType Leaf)) {
          $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
          $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
          $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }

          $Header = "HTTP/1.1 200 OK`r`nContent-Type: $ContentType`r`nContent-Length: $($Bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
          $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
          $Stream.Write($Bytes, 0, $Bytes.Length)
        } else {
          $Body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
          $Header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
          $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
          $Stream.Write($Body, 0, $Body.Length)
        }
      }
    } catch {
      # Ignora conexões interrompidas pelo cliente
    } finally {
      $Client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
