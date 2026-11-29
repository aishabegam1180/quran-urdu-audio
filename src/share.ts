// What gets shared for a verse, an ayah or a dua: a clear heading, labelled Arabic / Urdu / English,
// the reference, and a line inviting people to the app with its Play Store link.
import { APP_NAME, PLAY_LINK } from './config';

export type ShareItem = {
  kind: string; // heading, e.g. "Verse of the day" or "Dua of Ibrahim & Ismail (AS)"
  title?: string; // e.g. the dua's title
  ar: string;
  ur?: string;
  en?: string;
  ref: string; // e.g. "Al-Baqarah 2:127"
  quranFont?: boolean; // Arabic from the Indo-Pak text (uses the Indo-Pak font)
};

export const INVITE = `Listen, read the tafseer and learn more in the free app ${APP_NAME}`;

export function shareText(it: ShareItem) {
  const lines = [`🌙 ${it.kind}${it.title ? ` — ${it.title}` : ''}`, '', it.ar];
  if (it.ur) lines.push('', `اردو: ${it.ur}`);
  if (it.en) lines.push('', `English: ${it.en}`);
  lines.push('', `📖 ${it.ref}`, '', `📲 ${INVITE}:`, PLAY_LINK);
  return lines.join('\n');
}
