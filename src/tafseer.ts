// Tafseer to read, shown exactly as published (nothing changed, added or removed):
// • Urdu: Tafsir as-Sa'di, from QuranEnc.com (version kept with the data). QuranEnc's terms: no changes
//   to the content, credit QuranEnc.com, mention the version.
// • English: Al-Mukhtasar fi Tafsir al-Quran, Tafsir Center for Quranic Studies (tafsir.net), CC BY 4.0.
// Both are built into the app (works offline) and loaded the first time someone opens a tafseer.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { recordError } from './crash';
import { ayahIndex } from './quran';

type UrduData = { source: string; key: string; version: string; s: Record<string, [number, number, string][]> };
type EnglishData = { source: string; t: string[] };
export type TafseerLang = 'ur' | 'en' | 'both';

export type TafseerEntry = {
  ur: { text: string; from: number; to: number } | null; // the passage that explains this ayah
  urNote: string | null; // when a passage covers several ayahs, or the ayah has no passage of its own
  en: string | null;
};

let data: { ur: UrduData; en: EnglishData } | null = null;
let loading: Promise<{ ur: UrduData; en: EnglishData }> | null = null;

async function readJson<T>(mod: number): Promise<T> {
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  return JSON.parse(await new File(asset.localUri ?? asset.uri).text());
}

export function loadTafseer() {
  if (data) return Promise.resolve(data);
  if (!loading) {
    loading = (async () => {
      const [ur, en] = await Promise.all([
        readJson<UrduData>(require('../assets/quran/tafseer_ur.txt')),
        readJson<EnglishData>(require('../assets/quran/tafseer_en.txt')),
      ]);
      if (!ur?.s || en?.t?.length !== 6236) throw new Error('Tafseer data incomplete');
      data = { ur, en };
      return data;
    })().catch((e) => {
      loading = null;
      recordError('tafseer-load', e);
      throw e;
    });
  }
  return loading;
}

export const tafseerLoaded = () => data;

export function tafseerFor(surah: number, ayah: number): TafseerEntry {
  if (!data) return { ur: null, urNote: null, en: null };
  const rows = data.ur.s[String(surah)] ?? [];
  // the passages that cover this ayah (Sa'di sometimes explains a few ayahs together; a passage can continue)
  const covering = rows.filter(([f, t]) => f <= ayah && ayah <= t);
  let ur: TafseerEntry['ur'] = null;
  let urNote: string | null = null;
  if (covering.length) {
    const [f, t] = covering[0];
    ur = { text: covering.map((r) => r[2]).join('\n\n'), from: f, to: t };
    if (t > f) urNote = `Ayahs ${f}–${t} are explained together`;
  } else {
    // no passage of its own: show the nearest earlier one, which explains it
    const before = rows.filter(([f]) => f < ayah).pop();
    if (before) {
      const [f, t] = before;
      const same = rows.filter((r) => r[0] === f && r[1] === t);
      ur = { text: same.map((r) => r[2]).join('\n\n'), from: f, to: t };
      // say only what is certain: there is no passage for this ayah, and which one is shown instead
      urNote = `As-Sa'di has no separate tafseer for this ayah. Showing the nearest one before it (ayah ${f === t ? f : `${f}–${t}`}).`;
    }
  }
  return { ur, urNote, en: data.en.t[ayahIndex(surah, ayah)] ?? null };
}

export function tafseerCredit(lang: TafseerLang) {
  const v = data?.ur.version ?? '';
  const parts: string[] = [];
  if (lang !== 'en') parts.push(`Urdu: Tafsir as-Sa'di, QuranEnc.com${v ? `, version ${v}` : ''}`);
  if (lang !== 'ur') parts.push('English: Al-Mukhtasar, Tafsir Center for Quranic Studies (CC BY 4.0)');
  return parts.join(' · ');
}
