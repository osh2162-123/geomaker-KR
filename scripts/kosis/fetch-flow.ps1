param([string]$Out=(Join-Path $PSScriptRoot '../../data/kflow.js'))
# 시도×시도 행렬의 최신 완결 연도. API 키는 환경 변수에서만 읽고 출력/저장하지 않는다.
$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$key=$env:KOSIS_API_KEY
if(-not $key){$key=[Environment]::GetEnvironmentVariable('KOSIS_API_KEY','User')}
if(-not $key){throw 'KOSIS_API_KEY 환경 변수가 없습니다.'}
function Get-Flow([string]$query){
 try{ $endpoint=if($query.StartsWith('method=getList')){'Param/statisticsParameterData.do'}else{'statisticsData.do'}; $uri='https://kosis.kr/openapi/'+$endpoint+'?apiKey='+[Uri]::EscapeDataString($key)+'&orgId=101&tblId=DT_1B26003_A01&format=json&jsonVD=Y&'+$query; $r=Invoke-RestMethod -Uri $uri -TimeoutSec 60; if(@($r|Where-Object { $_.err -and $_.errMsg }).Count){throw 'KOSIS 자료 오류'};return $r }
 catch{Write-Host ('Request failure type: '+$_.Exception.GetType().Name+' line '+$_.InvocationInfo.ScriptLineNumber);throw 'KOSIS 이동 자료 요청 실패(주소와 키는 출력하지 않음)'}
}
Write-Host 'Read annual metadata'
$meta=Get-Flow 'method=getMeta&type=PRD'
$annual=@($meta|Where-Object {$_.PRD_SE -eq '년'})
if($annual.Count -ne 1){throw '연간 기간 메타데이터 확인 실패'}
$year=[string]$annual[0].END_PRD_DE
Write-Host ('Read data '+$year)
$rows=Get-Flow ('method=getList&itmId=T70&objL1=ALL&objL2=ALL&prdSe=Y&startPrdDe='+$year+'&endPrdDe='+$year)
$codes=@('11','26','27','28','29','30','31','36','41','51','43','44','52','46','47','48','50')
$pairs=@();$seen=@{}
foreach($r in $rows){
 $from=[string]$r.C1;$to=[string]$r.C2
 if($codes -notcontains $from -or $codes -notcontains $to -or $from -eq $to){continue}
 $v=0.0
 if(-not [double]::TryParse([string]$r.DT,[Globalization.NumberStyles]::Float,[Globalization.CultureInfo]::InvariantCulture,[ref]$v) -or $v -lt 0){throw '지역 간 이동값 누락/음수'}
 $id=$from+'-'+$to;if($seen.ContainsKey($id)){throw '지역쌍 중복'};$seen[$id]=$true
 $pairs+= [ordered]@{from=$from;to=$to;v=$v}
}
if($pairs.Count -ne 272){throw ('17개 시도 간 272쌍을 기대했으나 '+$pairs.Count+'쌍입니다.')}
$data=[ordered]@{src='국가데이터처 KOSIS';tbl='DT_1B26003_A01';year=$year;unit='명';pairs=@($pairs|Sort-Object from,to)}
$json=ConvertTo-Json -InputObject $data -Depth 6 -Compress
$body='window.GMDATA=window.GMDATA||{};window.GMDATA.kflow='+$json+';'+[Environment]::NewLine+'(window.GMVER=window.GMVER||{})["kflow"]="0000000000";'+[Environment]::NewLine
[IO.File]::WriteAllText([IO.Path]::GetFullPath($Out),$body,(New-Object Text.UTF8Encoding($false)))
Write-Output ('kflow: '+$year+'년, '+$pairs.Count+'쌍')
