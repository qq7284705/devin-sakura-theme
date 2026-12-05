Add-Type -AssemblyName System.Windows.Forms

$dialog = New-Object System.Windows.Forms.OpenFileDialog
$dialog.Title = '选择一张动漫少女背景图'
$dialog.Filter = '图片文件|*.png;*.jpg;*.jpeg;*.webp;*.avif|所有文件|*.*'
$dialog.Multiselect = $false
$dialog.CheckFileExists = $true

try {
    if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) {
        Write-Host '未选择图片，背景保持不变。'
        exit 0
    }

    $source = Get-Item -LiteralPath $dialog.FileName
    if ($source.Length -gt 25MB) {
        Write-Host '图片超过 25 MB，请先压缩后再选择。'
        exit 1
    }

    $allowed = @('.png', '.jpg', '.jpeg', '.webp', '.avif')
    $extension = $source.Extension.ToLowerInvariant()
    if ($allowed -notcontains $extension) {
        Write-Host '仅支持 PNG、JPG、JPEG、WebP 或 AVIF。'
        exit 1
    }

    $target = Join-Path $PSScriptRoot ("background" + $extension)
    $oldBackgrounds = @(
        'background.png',
        'background.jpg',
        'background.jpeg',
        'background.webp',
        'background.avif'
    ) | ForEach-Object { Join-Path $PSScriptRoot $_ }

    foreach ($old in $oldBackgrounds) {
        if ((Test-Path -LiteralPath $old) -and ($old -ne $target)) {
            Remove-Item -LiteralPath $old -Force
        }
    }

    if ($source.FullName -ne $target) {
        Copy-Item -LiteralPath $source.FullName -Destination $target -Force
    }
    Write-Host ''
    Write-Host '背景图已设置：' -NoNewline
    Write-Host $target
    Write-Host '请正常关闭当前 Devin，再双击“启动樱夜主题.cmd”重新载入背景。'
} finally {
    $dialog.Dispose()
}