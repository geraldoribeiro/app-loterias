# Regenera icones/icone-192.png e icones/icone-512.png com a mesma geometria do icone.svg.
# Rodar desta pasta: powershell -NoProfile -ExecutionPolicy Bypass -File .\gerar-icones.ps1
Add-Type -AssemblyName System.Drawing

$pasta = Join-Path $PSScriptRoot 'icones'
$cores = @(
    @{ x = 184; y = 184; cor = '#209869'; texto = '7'  },
    @{ x = 328; y = 184; cor = '#930089'; texto = '23' },
    @{ x = 184; y = 328; cor = '#260085'; texto = '41' },
    @{ x = 328; y = 328; cor = '#F78100'; texto = '58' }
)

foreach ($t in 192, 512) {
    $s = $t / 512.0
    $bmp = New-Object System.Drawing.Bitmap $t, $t
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $g.Clear([System.Drawing.Color]::FromArgb(17, 17, 17))

    $fonte = New-Object System.Drawing.Font('Arial', [float](58 * $s), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat
    $fmt.Alignment = [System.Drawing.StringAlignment]::Center
    $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center

    foreach ($b in $cores) {
        $c = [System.Drawing.ColorTranslator]::FromHtml($b.cor)
        $pincel = New-Object System.Drawing.SolidBrush $c
        $r = [float](66 * $s)
        $g.FillEllipse($pincel, [float]($b.x * $s - $r), [float]($b.y * $s - $r), [float]($r * 2), [float]($r * 2))
        $pincel.Dispose()
        $caixa = New-Object System.Drawing.RectangleF ([float]($b.x * $s - $r)), ([float]($b.y * $s - $r)), ([float]($r * 2)), ([float]($r * 2))
        $g.DrawString($b.texto, $fonte, [System.Drawing.Brushes]::White, $caixa, $fmt)
    }

    $fmt.Dispose(); $fonte.Dispose(); $g.Dispose()
    $arquivo = Join-Path $pasta "icone-$t.png"
    $bmp.Save($arquivo, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "$arquivo : $([int]((Get-Item $arquivo).Length)) bytes"
}
