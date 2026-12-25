# The same requests from PowerShell 7 (Windows, macOS or Linux). $Base is the server address.
param([string] $Base = 'http://localhost:8083')
$json = @{ ContentType = 'application/json' }

'# PUT twice'
1..2 | ForEach-Object {
    Invoke-RestMethod -Method Put -Uri "$Base/carts/ananya/items/RR-SKU-0042" @json -Body '{"quantity":2}' |
        ConvertTo-Json -Compress
}
'# POST twice'
1..2 | ForEach-Object {
    $r = Invoke-WebRequest -Method Post -Uri "$Base/orders" @json -Body '{"customer":"ananya","sku":"RR-SKU-0042","quantity":2}'
    "$($r.StatusCode) $($r.Headers.Location)"
}
'# DELETE twice (-SkipHttpErrorCheck returns the 404 instead of throwing)'
1..2 | ForEach-Object {
    (Invoke-WebRequest -Method Delete -Uri "$Base/carts/ananya/items/RR-SKU-0042" -SkipHttpErrorCheck).StatusCode
}
'# QUERY needs -CustomMethod'
$query = '{"store":"PNQ-BANER","maxPrice":40,"categories":["dairy"]}'
(Invoke-RestMethod -CustomMethod QUERY -Uri "$Base/products" @json -Body $query).sku -join ','
