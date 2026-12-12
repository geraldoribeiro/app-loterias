# Desenha uma previa do icone do tamanho que o lancador do Android usa:
# 48 px (lista de apps) e 108 px (gaveta), com e sem o recorte circular.
# Rodar desta pasta: powershell -NoProfile -ExecutionPolicy Bypass -File .\sondas\previa-icone.ps1
# Sem acento em nome de variavel: o PowerShell 5 le o arquivo sem BOM na codepage da
# maquina, e "$licenco" com cedilha estoura como token inesperado.
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path -Parent $PSScriptRoot
$saida = Join-Path $PSScriptRoot 'previa-icone.png'

function Nova-Circulo([System.Drawing.Bitmap]$base, [int]$l) {
    $b = New-Object System.Drawing.Bitmap $l, $l
    $g = [System.Drawing.Graphics]::FromImage($b)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)
    $c = New-Object System.Drawing.Drawing2D.GraphicsPath
    $c.AddEllipse(0, 0, $l, $l)
    # SetClip recebe o caminho, nao um Region: o PowerShell 5 escolhe a sobrecarga
    # SetClip(Rectangle) por conta propria e estoura em conversao de tipo.
    $g.SetClip($c)
    $g.DrawImage($base, 0, 0, $l, $l)
    $g.ResetClip()
    $g.DrawEllipse((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 0, 0, 0), 2)), 1, 1, $l - 3, $l - 3)
    $g.Dispose(); $c.Dispose()
    return $b
}

$arquivos = 'icone-512.png', 'icone-maskable-512.png'
$tela = New-Object System.Drawing.Bitmap 560, 300
$g2 = [System.Drawing.Graphics]::FromImage($tela)
$g2.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g2.Clear([System.Drawing.Color]::FromArgb(238, 236, 231))
$fonte = New-Object System.Drawing.Font('Segoe UI', 11)

for ($i = 0; $i -lt $arquivos.Count; $i++) {
    $base = New-Object System.Drawing.Bitmap (Join-Path $raiz ('icones\' + $arquivos[$i]))
    $x = 24 + $i * 268
    $g2.DrawString($arquivos[$i], $fonte, [System.Drawing.Brushes]::Black, $x, 8)
    $g2.DrawImage($base, $x, 34, 48, 48)
    $g2.DrawString('48 quadrado', $fonte, [System.Drawing.Brushes]::DimGray, $x + 60, 46)
    $c48 = Nova-Circulo $base 48
    $g2.DrawImage($c48, $x, 108, 48, 48)
    $g2.DrawString('48 circulo', $fonte, [System.Drawing.Brushes]::DimGray, $x + 60, 120)
    $c108 = Nova-Circulo $base 108
    $g2.DrawImage($c108, $x, 176, 108, 108)
    $g2.DrawString('108 circulo', $fonte, [System.Drawing.Brushes]::DimGray, $x + 122, 220)
    $c48.Dispose(); $c108.Dispose(); $base.Dispose()
}
$fonte.Dispose(); $g2.Dispose()
$tela.Save($saida, [System.Drawing.Imaging.ImageFormat]::Png)
$tela.Dispose()
Write-Output "$saida : $([int]((Get-Item $saida).Length)) bytes"
