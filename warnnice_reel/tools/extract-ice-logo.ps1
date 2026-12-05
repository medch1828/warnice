# Extract the geometric ice-cube emblem from video_2.mp4 (0:00-0:03) into assets/ice-logo.png.
# The reel picks up assets/ice-logo.png automatically; without it a vector stand-in is drawn.
#
# Needs ffmpeg on PATH:  winget install Gyan.FFmpeg
#
# Step 1 - preview candidate frames (writes assets/_ice_candidates.png, a 4x2 grid from 0-3s):
#   .\tools\extract-ice-logo.ps1 -Video ..\video_2.mp4 -Preview
# Step 2 - pick a time and crop box (width:height:x:y in source pixels), key out the background:
#   .\tools\extract-ice-logo.ps1 -Video ..\video_2.mp4 -Time 1.6 -Crop "520:520:280:560" -KeyColor 0xFFFFFF
#   (use -KeyColor none to keep the background, e.g. when the logo sits on a gradient)

param(
  [Parameter(Mandatory = $true)][string]$Video,
  [double]$Time = 1.5,
  [string]$Crop = "",
  [string]$KeyColor = "0xFFFFFF",
  [double]$Similarity = 0.12,
  [switch]$Preview
)

$ErrorActionPreference = "Stop"
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Error "ffmpeg not found. Install it with: winget install Gyan.FFmpeg  (then open a new terminal)"
}
if (-not (Test-Path $Video)) { Write-Error "Video not found: $Video" }

$assets = Join-Path $PSScriptRoot "..\assets"
New-Item -ItemType Directory -Force $assets | Out-Null

if ($Preview) {
  $out = Join-Path $assets "_ice_candidates.png"
  # 8 frames spread over 0-3s, tiled 4x2, each labelled with its timestamp
  ffmpeg -y -hide_banner -loglevel error -t 3 -i $Video `
    -vf "fps=8/3,scale=360:-1,drawtext=text='%{pts\:hms}':x=10:y=10:fontsize=22:fontcolor=red:box=1:boxcolor=white,tile=4x2" `
    -frames:v 1 $out
  Write-Host "Wrote $out - pick a time, then run again with -Time and -Crop."
  exit 0
}

$filters = @()
if ($Crop) { $filters += "crop=$Crop" }
if ($KeyColor -ne "none") { $filters += "colorkey=${KeyColor}:${Similarity}:0.08" }
$filters += "format=rgba"
$vf = ($filters -join ",")

$out = Join-Path $assets "ice-logo.png"
ffmpeg -y -hide_banner -loglevel error -ss $Time -i $Video -frames:v 1 -vf $vf $out
Write-Host "Wrote $out - reload the reel (served over http) to see it in the CTA, notification and app icon."
