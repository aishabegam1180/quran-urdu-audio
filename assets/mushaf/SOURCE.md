# Quran book view data (for version 2.0)

Copied by script from the Quranic Universal Library (QUL, Tarteel), downloaded by the owner on 22 Dec 2026.
- Page layout: "Indopak 15 lines - Qudratullah" (610 pages, 15 lines), qul.tarteel.ai/resources/mushaf-layout/12, licence CC BY 4.0. Follows the Mushaf published by Qudratullah Company, Lahore.
- Text: "Indopak Nastaleeq script - Word by Word" (83,668 words incl. ayah markers), licence "Sadaqa-e-Jaria".
- Font: "Indopak Nastaleeq font" (AlQuran IndoPak by QuranWBW), licence "Sadaqa-e-Jaria". Saved as assets/fonts/IndoPakNastaleeqQUL.ttf.
Credit in About: "Quran book view: page layout, text and font from the Quranic Universal Library (Tarteel), CC BY 4.0."

Files: mushaf15-words.txt = one word per line, in order (word id = line number).
mushaf15-layout.json = pages[page][line] = [firstWord, lastWord, centered, width] (width = line width ÷ font size, measured in this font) or ["s", surah] (surah name) or ["b"] (bismillah); ayahStart[k] = first word id of ayah k (Quran order).
Checked: every word appears exactly once, in order.

## Printed-style pages (added 28 Dec 2026)
- marks.json `rukuEnds`: the 558 ayahs (Quran order, 0-6235) whose end sign carries the ruku sign (ع), read by script from mushaf15-words.txt (U+06E0, or the combined sajda/ruku glyphs U+F63C, F683, F688, F68A, F68C, F68E of this font). Checked: 558 rukus, every surah ends on one, ayahs in each surah's rukus add up to its ayah count. Matches the open quran-meta list except where Indo-Pak prints differ (26:51/52, 26:68/69, 28:82, 31:30, 3:171).
- marks.json `surah`: [1 = Makki / 0 = Madani, order of revelation] for each surah, from quran-meta 7.1.0 (MIT, github.com/quran-center/quran-meta).
- flowers.png, cartouche-*.png: page decoration drawn for this app (no outside artwork).
- Margin ruku mark: number of the ruku in the surah (top), ayahs in that ruku (beside ع), number of the ruku in the para (bottom).

## 13-line pages (28 Dec 2026, now used by the app)
- mushaf13-layout.json: "Indopak 13 lines - Taj company" (847 pages, 13 lines), qul.tarteel.ai/resources/mushaf-layout/indopak-13-lines-layout-taj-company, licence CC BY 4.0, downloaded by the owner on 28 Dec 2026. Same word ids as mushaf15-words.txt (checked: all 83,668 words once, in order). Line widths measured with HarfBuzz in the same font (method checked against the 15-line file: identical values). ayahStart copied from the 15-line file (same words).
- mushaf15-layout.json is kept but no longer loaded.
