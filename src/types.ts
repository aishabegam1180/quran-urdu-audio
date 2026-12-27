import { Bookmark, DuaLang, Note, Track } from './library';
import { PrayerSettings } from './prayer';
import { ShareItem } from './share';
import { ReadState } from './reading';
import { Reminder } from './streak';
import { SurahInfo } from './surahs';
import { TafseerFile, TafseerPos } from './tafseerAudio';
import { Theme } from './theme';

export type Part = { track: Track; i: number };
export type SurahGroup = { info: SurahInfo; parts: Part[] };

export type Sleep =
  | { kind: 'off' }
  | { kind: 'minutes'; minutes: number; endsAt: number }
  | { kind: 'end' };

export type View = 'list' | 'player' | 'qibla' | 'notes' | 'saved' | 'duas' | 'feedback' | 'about' | 'tasbeeh' | 'asma' | 'streak' | 'readhome' | 'read' | 'prayer' | 'azkar' | 'tafseer' | 'book';

export type StreakInfo = {
  current: number;
  best: number;
  doneToday: boolean;
  todaySecs: number;
  week: { label: string; done: boolean; today: boolean; key: string }[];
  reminder: Reminder;
};

/** Everything the screens need from the app: state plus actions. */
export type AppCtx = {
  t: Theme;
  tracks: Track[];
  groups: SurahGroup[];
  index: number | null;
  track: Track | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  buffering: boolean;
  waiting: boolean; // Play tapped, sound not started yet (show a loading circle)
  /** set while an Arabic-only reciter plays the part ayah by ayah */
  arabicPos: { i: number; n: number; ayah: number } | null;
  goAyah: (k: number) => void;
  reciter: string; // 'urdu' or an Islamic Network reciter id
  reciterName: string;
  setReciter: (id: string) => void;
  openReciters: () => void;
  listened: Set<string>; // track ids played to the end
  upNext: { track: Track; left: number } | null; // countdown shown after a part ends
  playUpNext: () => void;
  cancelUpNext: () => void;
  prayer: PrayerSettings;
  setPrayer: (patch: Partial<PrayerSettings>) => void;
  label: (t: Track) => string;
  partLabel: (t: Track) => string;
  ayahText: (t: Track) => string;
  trackById: (id: string) => { track: Track; i: number } | null;
  trackForAyah: (surah: number, ayah: number) => number;
  pick: (i: number) => void;
  resume: (trackId: string, position: number) => void;
  playPause: () => void;
  skip: (delta: number) => void;
  go: (delta: number) => void;
  seek: (sec: number) => void;
  isDownloaded: (t: Track) => boolean;
  downloading: Record<string, boolean>;
  toggleDownload: (t: Track) => void;
  downloadAll: () => void;
  bulk: { done: number; total: number } | null;
  // bookmarks (with the exact time)
  bookmarks: Bookmark[];
  isBookmarked: (trackId: string) => boolean;
  toggleBookmark: () => void;
  removeBookmark: (trackId: string) => void;
  // notes
  notes: Note[];
  openNoteEditor: (note: Note | null) => void;
  deleteNote: (id: string) => void;
  // duas
  duaFavs: string[];
  toggleDuaFav: (id: string) => void;
  duaLang: DuaLang;
  today: Date;
  setDuaLang: (l: DuaLang) => void;
  // dates
  gregorianText: string;
  hijriText: string;
  hijriArabic: string;
  adjustHijri: () => void;
  // playback extras
  speed: number;
  setSpeed: (s: number) => void;
  toggleTheme: () => void;
  sleep: Sleep;
  sleepLeft: number;
  setSleep: (choice: 'off' | 'end' | number) => void;
  repeat: boolean;
  toggleRepeat: () => void;
  // reading the Quran
  reading: ReadState;
  setReading: (patch: Partial<ReadState>) => void;
  saveLastRead: (surah: number, ayah: number) => void;
  readTarget: { surah: number; ayah: number } | null;
  openReader: (surah: number, ayah?: number) => void;
  bookTarget: { surah: number; ayah: number } | null;
  openBook: (surah?: number, ayah?: number) => void;
  playSurahFromReader: (surah: number) => void;
  ayahSheet: { surah: number; ayah: number } | null;
  openAyah: (surah: number, ayah: number) => void;
  closeAyah: () => void;
  playAyahs: (surah: number, from: number, to: number, rangeId?: string) => void;
  stopAyah: () => void;
  ayahPlaying: string | null; // "2:255" while that ayah plays
  ayahRange: string | null; // the range being played, e.g. "94:5-6"
  openAyahNote: (ayahKey: string) => void;
  toggleAyahMark: (ayahKey: string) => void;
  toggleFavSurah: (surah: number) => void;
  hideVerseOfDay: () => void;
  // daily streak
  streak: StreakInfo;
  setReminder: (patch: Partial<Reminder>) => void;
  /** counts today's streak at once (azkar finished, a Tasbeeh round finished) */
  markStreakDay: () => void;
  /** opens the share sheet (picture card or text with the app link) */
  openShare: (item: ShareItem) => void;
  reminderBlocked: boolean;
  openIntro: () => void;
  // navigation
  view: View;
  navigate: (v: View) => void;
  // tafseer audio (Ibn Kathir)
  taf: {
    now: TafseerFile | null; // the recording loaded in the tafseer player
    playing: boolean;
    waiting: boolean;
    time: number;
    duration: number;
    speed: number;
    pos: TafseerPos; // where you stopped in each recording
    focus: number | null; // surah to show first (opened from the reading page)
  };
  playTafseer: (f: TafseerFile) => void;
  tafToggle: () => void;
  tafSkip: (d: number) => void;
  tafSeek: (sec: number) => void;
  setTafSpeed: (r: number) => void;
  openTafseerAudio: (surah?: number) => void;
  closeTafseerAudio: () => void;
  openPlayer: () => void;
  closePlayer: () => void;
  openSheet: () => void;
  closeSheet: () => void;
  openMenu: () => void;
};
