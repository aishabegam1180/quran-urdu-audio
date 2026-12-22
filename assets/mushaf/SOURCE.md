# Quran book view data (for version 2.0)

Copied by script from the Quranic Universal Library (QUL, Tarteel), downloaded by the owner on 22 Dec 2026.
- Page layout: "Indopak 15 lines - Qudratullah" (610 pages, 15 lines), qul.tarteel.ai/resources/mushaf-layout/12, licence CC BY 4.0. Follows the Mushaf published by Qudratullah Company, Lahore.
- Text: "Indopak Nastaleeq script - Word by Word" (83,668 words incl. ayah markers), licence "Sadaqa-e-Jaria".
- Font: "Indopak Nastaleeq font" (AlQuran IndoPak by QuranWBW), licence "Sadaqa-e-Jaria". Saved as assets/fonts/IndoPakNastaleeqQUL.ttf.
Credit in About: "Quran book view: page layout, text and font from the Quranic Universal Library (Tarteel), CC BY 4.0."

Files: mushaf15-words.txt = one word per line, in order (word id = line number).
mushaf15-layout.json = pages[page][line] = [firstWord, lastWord, centered, width] (width = line width ÷ font size, measured in this font) or ["s", surah] (surah name) or ["b"] (bismillah); ayahStart[k] = first word id of ayah k (Quran order).
Checked: every word appears exactly once, in order.
