import os
import subprocess
from pathlib import Path

NAMES = [
    "01-worthy",
    "02-resilient",
    "03-disciplined",
    "04-consistent",
    "05-confident",
    "06-assertive",
    "07-responsible",
    "08-committed",
    "09-loved",
    "10-kind",
    "11-humble",
    "12-honest",
    "13-smart",
    "14-beautiful",
    "15-grateful",
    "16-blessed",
    "whisper-heart-of-gold",
    "whisper-light-within",
    "whisper-warrior",
]

FFMPEG = os.environ.get("FFMPEG_PATH") or (
    r"C:\Users\sheli\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)
if not Path(FFMPEG).exists():
    FFMPEG = "ffmpeg"

base_dir = Path(__file__).resolve().parent
src_dir = base_dir / "for-aman" / "raw-recordings"
out_dir = base_dir  / "for-aman" / "audio"
out_dir.mkdir(parents=True, exist_ok=True)

files = sorted(
    [p for p in src_dir.iterdir() if p.suffix.lower() in {".m4a", ".wav", ".webm", ".ogg"}]
)

if len(files) != len(NAMES):
    print(f"Found {len(files)} files, expected {len(NAMES)}. Check the folder before converting.")

for src, stem in zip(files, NAMES):
    dst = out_dir / f"{stem}.mp3"
    subprocess.run(
        [FFMPEG, "-y", "-i", str(src), "-codec:a", "libmp3lame", "-q:a", "4", str(dst)],
        check=True,
    )
    print(f"{src.name} -> {dst}")