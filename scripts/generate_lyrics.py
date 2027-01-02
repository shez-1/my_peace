"""
LyricBridge generator for Peace.

Generates synced, timestamped Romanized transliteration + poetic English translation
JSON files in `lyrics/<track-id>.json` for all `audio/ruhani-*.mp3` files (or a
YouTube URL via `--youtube`).

Uses Python's standard library + Gemini 2.5 Flash REST API (no extra pip packages
required for local MP3 files).

Setup:
  1. Copy `.env.example` to `.env` and paste your Gemini API key from:
     https://aistudio.google.com/apikey
  2. Run:
     py scripts/generate_lyrics.py
"""

import argparse
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

SYSTEM_PROMPT = (
    "You are an expert translator specializing in Punjabi, Hindi, and Urdu Sufi poetry "
    "and devotional music. Given the audio or timestamped transcript, output strictly valid "
    "JSON matching the schema below with labeled sections (Intro, Verse 1, Chorus, Verse 2, "
    "Bridge, Outro). For each section, include a `label`, a start `timestamp` (M:SS), and "
    "an array of `lines` containing `timestamp` (M:SS when that line begins), "
    "`transliteration` (clean, natural Roman script), and `translation` (poetic, natural "
    "English preserving spiritual meaning). ALWAYS write out the full chorus every single "
    "time it repeats; NEVER use placeholders like 'Chorus repeats' or '(Repeat)'."
)

SCHEMA_HINT = """
Return ONLY raw JSON (no markdown fences) in this exact format:
{
  "sections": [
    {
      "label": "Chorus",
      "timestamp": "0:24",
      "lines": [
        {
          "timestamp": "0:24",
          "transliteration": "...",
          "translation": "..."
        }
      ]
    }
  ]
}
""".strip()

TRACK_META = {
    "maalak-naal-gallan": ("Maalak Naal Gallan", "Naam Ras"),
    "rehmat": ("Rehmat", "Naam Ras"),
    "bairaag": ("Bairaag", "High Vibe Record"),
    "chall-bullheya": ("Chall Bullheya", "Ruhani Safar · Bulleh Shah Kalam"),
    "uth-farida": ("Uth Farida Sutiya", "Jai Singh · Baba Farid Kalam"),
    "dil-tuttan": ("Dil Tuttan To Baad Rabb Mil Da Hai", "Noor Dhun Studio"),
    "jis-rabb-ne": ("Jis Rabb Ne Dard Ditta", "Noor Dhun Studio"),
}


def load_env(root: Path) -> None:
    env_path = root / ".env"
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


def call_gemini(api_key: str, model: str, parts: list) -> dict:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=240) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Gemini API HTTP {e.code}: {detail}") from e

    text = body["candidates"][0]["content"]["parts"][0]["text"].strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.MULTILINE).strip()
    data = json.loads(text)
    if not isinstance(data.get("sections"), list) or not data["sections"]:
        raise ValueError("Model returned JSON without a non-empty 'sections' array.")
    return data


def generate_from_mp3(api_key: str, model: str, mp3_path: Path, track_id: str, out_path: Path) -> None:
    title, artist = TRACK_META.get(track_id, (track_id.replace("-", " ").title(), "Ruhani"))
    print(f"Generating synced lyrics for {title} ({mp3_path.name})...")
    audio_b64 = base64.b64encode(mp3_path.read_bytes()).decode("ascii")
    parts = [
        {"inlineData": {"mimeType": "audio/mp3", "data": audio_b64}},
        {
            "text": (
                f"Song: {title} by {artist}.\n"
                "Listen carefully to the full song from start to finish and produce accurate "
                "M:SS timestamps for every sung line, natural Romanized transliteration, and "
                "poetic English translation. Repeat choruses in full whenever sung.\n\n"
                + SCHEMA_HINT
            )
        },
    ]
    data = call_gemini(api_key, model, parts)
    result = {
        "id": track_id,
        "title": title,
        "artist": artist,
        "sections": data["sections"],
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    line_count = sum(len(s.get("lines", [])) for s in result["sections"])
    print(f"  Saved {out_path} ({len(result['sections'])} sections, {line_count} lines)")


def extract_youtube_id(url: str) -> str:
    match = re.search(r"(?:v=|youtu\.be/|shorts/)([A-Za-z0-9_-]{11})", url)
    if not match:
        raise ValueError(f"Could not extract YouTube video ID from: {url}")
    return match.group(1)


def generate_from_youtube(api_key: str, model: str, yt_url: str, track_id: str, out_path: Path) -> None:
    try:
        from youtube_transcript_api import YouTubeTranscriptApi
    except ImportError as e:
        raise RuntimeError(
            "Install youtube-transcript-api first: py -m pip install youtube-transcript-api"
        ) from e

    vid = extract_youtube_id(yt_url)
    print(f"Fetching YouTube transcript for {vid}...")
    transcript = YouTubeTranscriptApi().fetch(vid, languages=["pa", "hi", "ur", "en"])
    lines = []
    for entry in transcript:
        sec = int(entry.start)
        ts = f"{sec // 60}:{sec % 60:02d}"
        lines.append(f"[{ts}] {entry.text}")

    parts = [
        {
            "text": (
                "Here is the timestamped transcript of a Punjabi/Hindi/Urdu devotional/Sufi song:\n\n"
                + "\n".join(lines)
                + "\n\n"
                + SCHEMA_HINT
            )
        }
    ]
    data = call_gemini(api_key, model, parts)
    title, artist = TRACK_META.get(track_id, (track_id.replace("-", " ").title(), "Ruhani"))
    result = {
        "id": track_id,
        "title": title,
        "artist": artist,
        "sections": data["sections"],
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"  Saved {out_path}")


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    load_env(root)

    parser = argparse.ArgumentParser(description="Generate synced bilingual lyrics JSON for Peace.")
    parser.add_argument("--id", help="Specific track id (e.g. rehmat) instead of all audio/ruhani-*.mp3")
    parser.add_argument("--youtube", help="Optional YouTube URL (uses youtube-transcript-api)")
    parser.add_argument("--model", default=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"))
    parser.add_argument("--force", action="store_true", help="Overwrite existing lyrics/<id>.json files")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.", file=sys.stderr)
        return 1

    lyrics_dir = root / "lyrics"
    if args.youtube:
        track_id = args.id or extract_youtube_id(args.youtube)
        generate_from_youtube(api_key, args.model, args.youtube, track_id, lyrics_dir / f"{track_id}.json")
        return 0

    audio_dir = root / "audio"
    mp3s = sorted(audio_dir.glob("ruhani-*.mp3"))
    if args.id:
        mp3s = [p for p in mp3s if p.stem == f"ruhani-{args.id}"]
        if not mp3s:
            print(f"Could not find audio/ruhani-{args.id}.mp3", file=sys.stderr)
            return 1

    for mp3 in mp3s:
        track_id = mp3.stem.removeprefix("ruhani-")
        out_path = lyrics_dir / f"{track_id}.json"
        if out_path.exists() and not args.force:
            print(f"Skipping {track_id} ({out_path.name} already exists; use --force to regenerate)")
            continue
        generate_from_mp3(api_key, args.model, mp3, track_id, out_path)

    print("Done! Open Peace locally or push to GitHub Pages to see the synced lyrics.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
