# Regenera os PNGs de icones/ com a mesma geometria do icone.svg:
#   icone-192.png, icone-512.png        -> purpose "any"
#   icone-maskable-512.png              -> purpose "maskable" (a arte cabe dentro do circulo do lancador)
# Rodar desta pasta: powershell -NoProfile -ExecutionPolicy Bypass -File .\gerar-icones.ps1
Add-Type -AssemblyName System.Drawing

$pasta = Join-Path $PSScriptRoot 'icones'
$fundo = '#0B3D2E'
$textos = @('7', '23', '41', '58')
$cores = @('#209869', '#930089', '#260085', '#F78100')

# Tudo declarado no desenho de 512; as outras medidas escalam por $s.
$desenhos = @(
    @{ arquivo = 'icone-192.png';         t = 192; r = 112; a = 136; b = 376; fonte = 96 },
    @{ arquivo = 'icone-512.png';         t = 512; r = 112; a = 136; b = 376; fonte = 96 },
    @{ arquivo = 'icone-maskable-512.png'; t = 512; r = 86;  a = 166; b = 346; fonte = 74 }
)

foreach ($d in $desenhos) {
    $s = $d.t / 512.0
    $bmp = New-Object System.Drawing.Bitmap $d.t, $d.t
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.ColorTranslator]::FromHtml($fundo))

    $fonte = New-Object System.Drawing.Font('Arial', [float]($d.fonte * $s), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat
    $fmt.Alignment = [System.Drawing.StringAlignment]::Center
    $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center

    $centros = @(, @($d.a, $d.a)) + @(, @($d.b, $d.a)) + @(, @($d.a, $d.b)) + @(, @($d.b, $d.b))
    for ($i = 0; $i -lt 4; $i++) {
        $cx = [float]($centros[$i][0] * $s)
        $cy = [float]($centros[$i][1] * $s)
        $r = [float]($d.r * $s)

        $pincel = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($cores[$i]))
        $g.FillEllipse($pincel, ($cx - $r), ($cy - $r), ($r * 2), ($r * 2))
        $pincel.Dispose()

        $caixa = New-Object System.Drawing.RectangleF ($cx - $r), ($cy - $r), ($r * 2), ($r * 2)
        $g.DrawString($textos[$i], $fonte, [System.Drawing.Brushes]::White, $caixa, $fmt)
    }

    $fmt.Dispose(); $fonte.Dispose(); $g.Dispose()
    $arquivo = Join-Path $pasta $d.arquivo
    if (Test-Path $arquivo) { Remove-Item $arquivo -Force }
    $bmp.Save($arquivo, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "$arquivo : $([int]((Get-Item $arquivo).Length)) bytes"
}
