// Quran book view data: the Indo-Pak 15-line page layout (Qudratullah print, 610 pages) with its word-by-word
// text and font, from the Quranic Universal Library (QUL, Tarteel). Copied by script; see assets/mushaf/SOURCE.md.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import * as Font from 'expo-font';
import { recordError } from './crash';
import { SURAH_START } from './quran';

export const BOOK_FONT = 'IndoPakNastaleeqQUL';
export const BOOK_PAGES = 847;
export const BOOK_CREDIT =
  'Quran book view: Indo-Pak 13-line page layout (Taj Company print), text and font from the Quranic Universal Library (QUL, Tarteel), CC BY 4.0. Ruku marks from the ruku signs in that text. Makki/Madani and order of revelation: quran-meta (MIT). Page decoration made for this app';

/** One line of a page: ayah words [first word id, last word id, centred 0/1, width ÷ font size],
 *  a surah name ['s', surah] or the bismillah ['b']. */
export type BookLine = [number, number, number, number] | ['s', number] | ['b'];

type Layout = { name: string; pages: BookLine[][]; ayahStart: number[] };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LAYOUT: Layout = require('../assets/mushaf/mushaf13-layout.json');

/** Ruku mark for the margin, as printed in Indo-Pak Qurans: [ruku number in the surah, ayahs in this ruku,
 *  ruku number in the para]. */
export type RukuMark = [number, number, number];

type Marks = {
  rukuEnds: number[];
  surah: [number, number][];
  paraStarts: number[];
  paraNames: string[];
  manzilStarts: number[];
};
// Ruku ends (ayah, Quran order 0–6235) read by script from the ruku sign (ع) in the QUL Indo-Pak text itself,
// so the margin always matches the signs in the lines (558 rukus). Makki/Madani and revelation order of each
// surah from the open quran-meta data (MIT, github.com/quran-center/quran-meta).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MARKS: Marks = require('../assets/mushaf/marks.json');

/** Makki (true) or Madani, and the order of revelation, of a surah. */
// Paras as in Indo-Pak Qurans: where each starts is read by script from the para-end sign in the QUL text
// (7 paras start an ayah or more apart from the Madinah mushaf, e.g. para 4 at 3:92, para 21 at 29:45).
// Each para's name is its opening words, copied from the same text. Manzils (7) from quran-meta.
export const PARA_STARTS = MARKS.paraStarts;
export const PARA_NAMES = MARKS.paraNames;

/** The para (1–30) an ayah (Quran order 0–6235) belongs to, as in Indo-Pak Qurans. */
export function paraOf(k: number) {
  let j = 0;
  while (j + 1 < PARA_STARTS.length && PARA_STARTS[j + 1] <= k) j++;
  return j + 1;
}

/** The manzil (1–7) of an ayah. */
export function manzilOf(k: number) {
  let j = 0;
  while (j + 1 < MARKS.manzilStarts.length && MARKS.manzilStarts[j + 1] <= k) j++;
  return j + 1;
}

export function surahKind(surah: number) {
  const m = MARKS.surah[surah - 1] ?? [1, 0];
  return { makki: m[0] === 1, order: m[1] };
}

export type Book = {
  pages: BookLine[][];
  rukuMarks: Map<string, RukuMark[]>; // key "page:line"
  surahRukus: Int16Array; // number of rukus in each surah (index surah - 1)
  words: string[]; // words[id - 1]
  wordAyah: Int16Array; // ayah (0–6235, Quran order) of each word, by word id
  ayahPage: Int16Array; // page index (0–609) where each ayah starts
  pageFirstAyah: Int16Array; // first ayah that starts on (or continues onto) each page
};

let book: Book | null = null;
let loading: Promise<Book> | null = null;

/** Surah and ayah number of an ayah counted through the Quran (0–6235). */
export function ayahOf(k: number): { surah: number; ayah: number } {
  let lo = 0;
  let hi = SURAH_START.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SURAH_START[mid] <= k) lo = mid;
    else hi = mid - 1;
  }
  return { surah: lo + 1, ayah: k - SURAH_START[lo] + 1 };
}

export function bookLoaded() {
  return book;
}

export function loadBook(): Promise<Book> {
  if (book) return Promise.resolve(book);
  if (!loading) {
    loading = (async () => {
      const asset = Asset.fromModule(require('../assets/mushaf/mushaf15-words.txt'));
      const [, text] = await Promise.all([
        Font.loadAsync({ [BOOK_FONT]: require('../assets/fonts/IndoPakNastaleeqQUL.ttf') }),
        asset.downloadAsync().then(() => new File(asset.localUri ?? asset.uri).text()),
      ]);
      const words = text.split('\n');
      if (words[words.length - 1] === '') words.pop(); // the file ends with a new line
      const starts = LAYOUT.ayahStart;
      if (words.length < 83668 || starts.length !== 6236 || LAYOUT.pages.length !== BOOK_PAGES) throw new Error('Book data incomplete');
      const wordAyah = new Int16Array(words.length + 2);
      let k = 0;
      for (let id = 1; id <= words.length; id++) {
        while (k + 1 < starts.length && starts[k + 1] <= id) k++;
        wordAyah[id] = k;
      }
      const ayahPage = new Int16Array(6236);
      const pageFirstAyah = new Int16Array(BOOK_PAGES);
      LAYOUT.pages.forEach((lines, p) => {
        let first = -1;
        for (const l of lines) {
          if (typeof l[0] !== 'number') continue;
          if (first < 0) first = wordAyah[l[0]];
          for (let id = l[0]; id <= (l[1] as number); id++) {
            const a = wordAyah[id];
            if (starts[a] === id) ayahPage[a] = p;
          }
        }
        pageFirstAyah[p] = first < 0 ? (p ? pageFirstAyah[p - 1] : 0) : first;
      });
      // where each ruku ends: the page and line holding the last word of that ayah
      const wordLine = new Map<number, string>();
      LAYOUT.pages.forEach((lines, p) =>
        lines.forEach((l, n) => {
          if (typeof l[0] === 'number') for (let id = l[0]; id <= (l[1] as number); id++) wordLine.set(id, `${p}:${n}`);
        }),
      );
      const juzOf = (k: number) => paraOf(k) - 1;
      const rukuMarks = new Map<string, RukuMark[]>();
      const surahRukus = new Int16Array(114);
      let prevEnd = -1;
      let prevSurah = 0;
      let inSurah = 0;
      let prevJuz = -1;
      let inJuz = 0;
      for (const k of MARKS.rukuEnds) {
        const { surah } = ayahOf(k);
        if (surah !== prevSurah) {
          inSurah = 0;
          prevEnd = SURAH_START[surah - 1] - 1;
          prevSurah = surah;
        }
        const j = juzOf(k);
        if (j !== prevJuz) {
          inJuz = 0;
          prevJuz = j;
        }
        inSurah++;
        inJuz++;
        surahRukus[surah - 1] = inSurah;
        const lastWord = (k + 1 < starts.length ? starts[k + 1] : words.length + 1) - 1;
        const key = wordLine.get(lastWord);
        if (key) rukuMarks.set(key, [...(rukuMarks.get(key) ?? []), [inSurah, k - prevEnd, inJuz]]);
        prevEnd = k;
      }
      book = { pages: LAYOUT.pages, words, wordAyah, ayahPage, pageFirstAyah, rukuMarks, surahRukus };
      return book;
    })().catch((e) => {
      loading = null;
      recordError('book-load', e);
      throw e;
    });
  }
  return loading;
}
