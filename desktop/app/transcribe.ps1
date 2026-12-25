$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine ([cultureinfo]'zh-CN')
try {
    $engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
    $engine.SetInputToWaveFile($env:WANWAN_WAV)
    $lines = New-Object 'System.Collections.Generic.List[string]'
    $segments = New-Object 'System.Collections.Generic.List[object]'
    while ($true) {
        try { $result = $engine.Recognize([TimeSpan]::FromSeconds(15)) }
        catch { if ($lines.Count) { break } else { throw } }
        if (!$result) { break }
        if ($result.Text) {
            $lines.Add($result.Text)
            try {
                $audio = $result.Audio
                if ($audio -and $audio.Duration.TotalMilliseconds -gt 0) {
                    $start = [int]$audio.AudioPosition.TotalMilliseconds
                    $stop = $start + [int]$audio.Duration.TotalMilliseconds
                    $segments.Add([PSCustomObject]@{start=$start;stop=$stop;text=$result.Text})
                }
            } catch { continue }
        }
    }
    [Console]::OutputEncoding = [Text.Encoding]::UTF8
    $payload = [PSCustomObject]@{text=($lines -join ' ');segments=$segments.ToArray();complete=($segments.Count -eq $lines.Count)}
    [Console]::WriteLine(($payload | ConvertTo-Json -Depth 4 -Compress))
} finally { $engine.Dispose() }
