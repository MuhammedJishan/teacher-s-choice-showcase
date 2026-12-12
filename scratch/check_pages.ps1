$word = New-Object -ComObject Word.Application
$word.Visible = $false
$docPath = Join-Path (Get-Location) "docs\report\ReadySphere_Conference_Paper.docx"
$doc = $word.Documents.Open($docPath)
$pages = $doc.ComputeStatistics(2)
Write-Host "DOCX PAGE COUNT: $pages"
$doc.Close([ref]$false)
$word.Quit()

