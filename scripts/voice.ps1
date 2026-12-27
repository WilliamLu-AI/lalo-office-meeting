# Adapted from Lalo Office narration.py. Only the fixed script runs as code.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$source = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())) | ConvertFrom-Json
$speaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $language = $source.lang.Split('-')[0]
    $voices = $speaker.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq $language
    }
    $best = $voices | Sort-Object -Property @{Expression={$_.VoiceInfo.Culture.Name -eq $source.lang}; Descending=$true},
        @{Expression={$_.VoiceInfo.Gender -eq 'Female'}; Descending=$true} | Select-Object -First 1
    if (-not $best) { throw 'No matching voice' }
    $speaker.SelectVoice($best.VoiceInfo.Name)
    foreach ($note in $source.notes) {
        $stream = [IO.MemoryStream]::new()
        try {
            $speaker.SetOutputToWaveStream($stream)
            $speaker.Speak([string]$note)
            $speaker.SetOutputToNull()
            [Console]::WriteLine([Convert]::ToBase64String($stream.ToArray()))
        } finally { $stream.Dispose() }
    }
} finally { $speaker.Dispose() }
