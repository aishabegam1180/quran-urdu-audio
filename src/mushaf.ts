// Quran book view data: the Indo-Pak 15-line page layout (Qudratullah print, 610 pages) with its word-by-word
// text and font, from the Quranic Universal Library (QUL, Tarteel). Copied by script; see assets/mushaf/SOURCE.md.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import * as Font from 'expo-font';
import { recordError } from './crash';
import { SURAH_START } from './quran';

export const BOOK_FONT = 'IndoPakNastaleeqQUL';
export const BOOK_PAGES = 610;
export const BOOK_CREDIT =
  'Quran book view: Indo-Pak 15-line page layout (Qudratullah print), text and font from the Quranic Universal Library (QUL, Tarteel), CC BY 4.0';

/** One line of a page: ayah words [first word id, last word id, centred 0/1, width ÷ font size],
 *  a surah name ['s', surah] or the bismillah ['b']. */
export type BookLine = [number, number, number, number] | ['s', number] | ['b'];

type Layout = { name: string; pages: BookLine[][]; ayahStart: number[] };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LAYOUT: Layout = require('../assets/mushaf/mushaf15-layout.json');

export type Book = {
  pages: BookLine[][];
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
      book = { pages: LAYOUT.pages, words, wordAyah, ayahPage, pageFirstAyah };
      return book;
    })().catch((e) => {
      loading = null;
      recordError('book-load', e);
      throw e;
    });
  }
  return loading;
}
