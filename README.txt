FOR MY ANGEL — GITHUB PAGES SETUP

1. Unzip or place these items in your repo root:
   - index.html
   - sw.js (offline support)
   - manifest.webmanifest & icon PNGs
   - README.txt
   - audio/ (folder for your voice recordings)

2. Voice recordings (20 optional .mp3 files — buttons only appear for files present):
   Affirmations (spoken script matches the app text):
   - 01-worthy.mp3        → "I am worthy."
   - 02-resilient.mp3     → "I am resilient."
   - 03-disciplined.mp3    → "I am disciplined."
   - 04-consistent.mp3     → "I am consistent."
   - 05-confident.mp3      → "I am confident."
   - 06-assertive.mp3      → "I am assertive."
   - 07-responsible.mp3    → "I am responsible."
   - 08-committed.mp3      → "I am committed."
   - 09-loved.mp3          → "I am loved."
   - 10-kind.mp3           → "I am kind."
   - 11-humble.mp3         → "I am humble."
   - 12-honest.mp3         → "I am honest."
   - 13-smart.mp3          → "I am smart."
   - 14-beautiful.mp3      → "I am beautiful."
   - 15-grateful.mp3       → "I am grateful."
   - 16-blessed.mp3        → "And I am blessed."

   Whispers (for the ♥ Reminder button):
   - whisper-heart-of-gold.mp3   → "Remember how rare your heart is, gorgeous. It is full of gold."
   - whisper-light-within.mp3  → "Even on the quiet or heavy days, that light inside of you never goes out."
   - whisper-warrior.mp3         → "You are the strongest person I have ever met. You are so brave, my love."

   Special keepsake (for the ✦ Little Man button & top of Keepsakes):
   - birthday-little-man.mp3     → "Happy birthday, Mummy. I love you."

   Ruhani Sufi / devotional tracks (for the Ruhani tab, streamed on demand & cached on play):
   - ruhani-maalak-naal-gallan.mp3 → Maalak Naal Gallan (Naam Ras)
   - ruhani-rehmat.mp3             → Rehmat (Naam Ras)
   - ruhani-bairaag.mp3            → Bairaag (High Vibe Record)
   - ruhani-chall-bullheya.mp3     → Chall Bullheya (Ruhani Safar · Bulleh Shah Kalam)
   - ruhani-uth-farida.mp3         → Uth Farida Sutiya (Jai Singh · Baba Farid Kalam)
   - ruhani-dil-tuttan.mp3         → Dil Tuttan To Baad Rabb Mil Da Hai (Noor Dhun Studio)
   - ruhani-jis-rabb-ne.mp3        → Jis Rabb Ne Dard Ditta (Noor Dhun Studio)

3. Upload to GitHub Pages & Android APK:
   - Push to `main` to deploy the web app automatically to GitHub Pages.
   - GitHub Actions (`.github/workflows/build-android-apk.yml`) builds `Peace-Android.apk` and publishes it to the `android-latest` GitHub Release.
