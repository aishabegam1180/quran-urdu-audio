// Tafseer audio: Tafseer Ibn Kathir in Urdu (translation by Maulana Muhammad Junagarhi), recorded by
// Urdu Books Audio (Islamic Audio Books), who share their audios free of charge.
// The recordings are played online from their Internet Archive collection, exactly as published:
// one recording per surah, plus an introduction. Nothing is stored in the app.
// The file list is read from the Internet Archive when the screen first opens, and kept on the phone.
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Switch for the whole feature (turn off if the recording group ever asks). */
export const TAFSEER_AUDIO_ON = true;

const IDENT = 'Tafsir-ibne-kaseer-kathir-urdu-----audio-mp3-hq';
const META_URL = `https://archive.org/metadata/${IDENT}/files`;
const KEY_LIST = 'tafseerAudioList.v1';
const KEY_POS = 'tafseerAudioPos.v1';

export const TAFSEER_AUDIO_CREDIT =
  'Tafseer Ibn Kathir (Hafiz Imaduddin Ibn Kathir), Urdu translation by Maulana Muhammad Junagarhi. ' +
  'Audio recorded by Urdu Books Audio (Islamic Audio Books), who share it free of charge. Played from the Internet Archive.';
export const TAFSEER_AUDIO_LINK = `https://archive.org/details/${IDENT}`;

/** n = 0 is the introduction, 1–114 the surahs. */
export type TafseerFile = { n: number; name: string; secs: number; bytes: number };

export const tafseerUrl = (f: TafseerFile) => `https://archive.org/download/${IDENT}/${encodeURIComponent(f.name)}`;

type ArchiveFile = { name: string; source?: string; length?: string; size?: string };

function parse(files: ArchiveFile[]): TafseerFile[] {
  const byN = new Map<number, TafseerFile>();
  for (const f of files) {
    const m = f.name.match(/^(\d{3}) .*\.mp3$/i);
    if (!m || f.source !== 'original') continue;
    const n = Number(m[1]);
    if (n > 114 || byN.has(n)) continue;
    byN.set(n, { n, name: f.name, secs: Number(f.length) || 0, bytes: Number(f.size) || 0 });
  }
  return [...byN.values()].sort((a, b) => a.n - b.n);
}

/** The list of recordings: from the phone if saved before (then refreshed quietly), else from the internet. */
export async function loadTafseerFiles(): Promise<TafseerFile[]> {
  try {
    const saved = await AsyncStorage.getItem(KEY_LIST);
    if (saved) {
      const list = JSON.parse(saved) as TafseerFile[];
      if (list.length >= 115) return list;
    }
  } catch {
    // fall through to the internet
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(META_URL, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = parse(Array.isArray(data) ? data : (data.result ?? []));
    if (list.length < 115) throw new Error(`only ${list.length} recordings found`);
    AsyncStorage.setItem(KEY_LIST, JSON.stringify(list)).catch(() => {});
    return list;
  } finally {
    clearTimeout(timer);
  }
}

/** Where you stopped in each recording, and the last one played. */
export type TafseerPos = { last: number | null; pos: Record<number, number> };

export async function loadTafseerPos(): Promise<TafseerPos> {
  try {
    const raw = await AsyncStorage.getItem(KEY_POS);
    if (raw) return { last: null, pos: {}, ...JSON.parse(raw) };
  } catch {
    // start fresh
  }
  return { last: null, pos: {} };
}

export function saveTafseerPos(p: TafseerPos) {
  AsyncStorage.setItem(KEY_POS, JSON.stringify(p)).catch(() => {});
}

/** "2 h 15 min", "45 min" */
export function hoursText(secs: number) {
  const m = Math.round(secs / 60);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60);
  return `${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
