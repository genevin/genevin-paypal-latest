$ErrorActionPreference = 'Stop'
$target = Join-Path (Get-Location) 'src\lib\tracking-pdf.server.ts'
if (-not (Test-Path -LiteralPath $target)) { throw "File tidak ditemukan: $target. Jalankan dari folder source GeneVin." }
$content = [System.IO.File]::ReadAllText($target).Replace("`r`n", "`n")
$original = $content

$oldHeading = @'
  heading(title: string, subtitle: string, dateText: string) {
    this.ensure(65)
    const titleSize = 18
    const lines = wrap(title, this.bold, titleSize, 330)
    lines.forEach((line, i) => {
      this.page.drawText(line, {
        x: M, y: this.y - 18 - i * 21, size: titleSize, font: this.bold, color: C.navy,
      })
    })
    this.page.drawText(clean(subtitle), {
      x: M, y: this.y - 43 - (lines.length - 1) * 21, size: 8, font: this.regular, color: C.muted,
    })
    this.page.drawText(clean(dateText), {
      x: W - M - 142, y: this.y - 15, size: 7.5, font: this.regular, color: C.muted,
    })
    this.y -= 63 + (lines.length - 1) * 18
  }
'@
$newHeading = @'
  heading(title: string, subtitle: string, dateText: string) {
    this.ensure(65)
    const titleSize = 18
    const lines = wrap(title, this.bold, titleSize, 330)
    lines.forEach((line, i) => {
      const lineWidth = this.bold.widthOfTextAtSize(line, titleSize)
      this.page.drawText(line, {
        x: Math.max(M, W - M - lineWidth), y: this.y - 18 - i * 21,
        size: titleSize, font: this.bold, color: C.navy,
      })
    })
    const subtitleText = clean(subtitle)
    const subtitleWidth = this.regular.widthOfTextAtSize(subtitleText, 8)
    this.page.drawText(subtitleText, {
      x: Math.max(M, W - M - subtitleWidth),
      y: this.y - 43 - (lines.length - 1) * 21, size: 8, font: this.regular, color: C.muted,
    })
    const dateClean = clean(dateText)
    const dateWidth = this.regular.widthOfTextAtSize(dateClean, 7.5)
    this.page.drawText(dateClean, {
      x: W - M - dateWidth, y: this.y - 15, size: 7.5, font: this.regular, color: C.muted,
    })
    this.y -= 63 + (lines.length - 1) * 18
  }
'@
if (-not $content.Contains($oldHeading)) { throw 'Blok heading() tidak cocok dengan versi file aktif. Tidak ada perubahan yang ditulis.' }
$content = $content.Replace($oldHeading, $newHeading)

if (-not $content.Contains("'PAYMENT STATUS'")) { throw 'Label PAYMENT STATUS tidak ditemukan. Tidak ada perubahan yang ditulis.' }
$content = $content.Replace("'PAYMENT STATUS'", "'GENEVIN ORDER STATUS'")
$content = $content.Replace("'PAYMENT / RECORD DATE'", "'ORDER / RECORD DATE'")

$oldGrid = @'
  writer.infoGrid([
    ['Customer email', email],
    ['Customer name', manual?.name],
    ['Payment / transaction ID', order?.paymentId],
    ['Record type', isWhop ? 'Whop order' : 'Manual report'],
    ['Order created', date(createdAt)],
    ['Order completed', date(completedAt)],
    ['Last updated', date(order?.updatedAt ?? manual?.updatedAt)],
    ['Payment amount', 'Not available in stored GeneVin order record'],
    ['Currency', 'Not available in stored GeneVin order record'],
    ['Payment method', 'Not available in stored GeneVin order record'],
    ['Refund / dispute status', 'Not available in stored GeneVin order record'],
  ])
'@
$newGrid = @'
  writer.infoGrid([
    ['Customer email', email],
    ['Payment / transaction ID', order?.paymentId],
    ['Customer name', manual?.name],
    ['Payment amount', 'Not available in stored GeneVin order record'],
    ['Order created', date(createdAt)],
    ['Currency', 'Not available in stored GeneVin order record'],
    ['Order completed', date(completedAt)],
    ['Payment method', 'Not available in stored GeneVin order record'],
    ['Last updated', date(order?.updatedAt ?? manual?.updatedAt)],
    ['Refund / dispute status', 'Not available in stored GeneVin order record'],
    ['Record type', isWhop ? 'Whop order' : 'Manual report'],
    ['Payment verification', 'Not independently confirmed by this GeneVin record'],
  ])
'@
if (-not $content.Contains($oldGrid)) { throw 'Blok Transaction and Customer Details tidak cocok dengan versi file aktif. Tidak ada perubahan yang ditulis.' }
$content = $content.Replace($oldGrid, $newGrid)

if ($content -eq $original) { throw 'Tidak ada perubahan yang terdeteksi.' }
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "${target}.backup-layout-$stamp"
[System.IO.File]::Copy($target, $backup)
[System.IO.File]::WriteAllText($target, $content, [System.Text.UTF8Encoding]::new($false))
Write-Host "PDF layout updated successfully." -ForegroundColor Green
Write-Host "Backup: $backup"
Write-Host "Updated: $target"
