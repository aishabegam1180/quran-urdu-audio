import { Amiri_400Regular } from '@expo-google-fonts/amiri/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Marcellus_400Regular } from '@expo-google-fonts/marcellus/400Regular';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import {
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Platform, Share, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Bookmark,
  DEFAULT_SETTINGS,
  Note,
  Settings,
  Track,
  download,
  formatMB,
  downloadedIds,
  loadBookmarks,
  loadDuaFavs,
  loadNotes,
  loadProgress,
  loadSettings,
  fetchTracks,
  loadCachedTracks,
  removeDownload,
  saveBookmarks,
  saveDuaFavs,
  saveNotes,
  saveProgress,
  saveSettings,
  sourceFor,
  cachedSource,
  cachedUrl,
  prefetchTrack,
  prefetchUrl,
  isDownloaded as fileSaved,
} from './src/library';
import { installCrashHandler, recordError, safe, takeLastCrash } from './src/crash';
import { ErrorBoundary } from './src/ErrorBoundary';
import { URDU, isArabic, reciterLabel } from './src/reciters';
import { DEFAULT_PRAYER, PRAYER_KEY, PrayerSettings } from './src/prayer';
import { arabicNumber } from './src/duas';
import { HIJRI_MONTHS, HIJRI_MONTHS_AR, toHijri } from './src/hijri';
import { askReminderPermission, refreshReminders } from './src/reminders';
import {
  Reminder,
  StreakData,
  addListening,
  GOAL_SECONDS,
  currentStreak,
  doneToday,
  emptyStreak,
  lastWeek,
  loadStreak,
  rollDay,
  saveStreak,
} from './src/streak';
import { AboutScreen } from './src/screens/AboutScreen';
import { DuasScreen } from './src/screens/DuasScreen';
import { FeedbackScreen } from './src/screens/FeedbackScreen';
import { IntroScreen } from './src/screens/IntroScreen';
import { AyahSheet, ReadHomeScreen, ReadSurahScreen } from './src/screens/ReadScreens';
import { ayahAudioUrl, loadQuran, partRange } from './src/quran';
import { DEFAULT_READ, ReadState, ayahKey, loadReading, saveReading } from './src/reading';
import { MushafScreen } from './src/screens/MushafScreen';
import { ListScreen } from './src/screens/ListScreen';
import { MoreSheet } from './src/screens/MoreSheet';
import { NoteDraft, NoteEditor } from './src/screens/NoteEditor';
import { NotesScreen } from './src/screens/NotesScreen';
import { QiblaScreen } from './src/screens/QiblaScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { SleepSheet } from './src/screens/SleepSheet';
import { AsmaScreen } from './src/screens/AsmaScreen';
import { StreakScreen } from './src/screens/StreakScreen';
import { TasbeehScreen } from './src/screens/TasbeehScreen';
import { PrayerScreen } from './src/screens/PrayerScreen';
import { AzkarScreen } from './src/screens/AzkarScreen';
import { TafseerAudioScreen } from './src/screens/TafseerAudioScreen';
import { loadTafseer } from './src/tafseer';
import { loadTafseerPos, saveTafseerPos, TafseerFile, TafseerPos, tafseerUrl } from './src/tafseerAudio';
import { ShareSheet } from './src/screens/ShareSheet';
import { ShareItem } from './src/share';
import { ReciterSheet } from './src/screens/ReciterSheet';
import { SURAHS, surahInfo } from './src/surahs';
import { DARK, LIGHT } from './src/theme';
import { AppCtx, Sleep, SurahGroup, View as Screen } from './src/types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const SKIP_SECONDS = 10;
const KEY_INTRO = 'intro.seen.v2'; // v2 (1.8): everyone sees the new welcome cards once
const STREAK_TICK = 5; // seconds of listening counted per tick
const FADE_SECONDS = 10;
const KEY_LISTENED = 'listened.v1';
// where you were with an Arabic reciter (the Urdu place is kept separately, as before)
const KEY_AR_POS = 'arabicPos.v1';
const KEY_REMINDERS_DAY = 'remindersRefreshed.v1'; // the day reminders were last re-planned
type ArPos = { trackId: string; ayah: number };

installCrashHandler();
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsDone, fontError] = useFonts({
    Amiri_400Regular,
    Marcellus_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    NotoNastaliqUrdu_400Regular,
  });
  // if a font ever fails to load, carry on with the phone's own font rather than waiting forever
  const fontsLoaded = fontsDone || !!fontError;
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);
  return (
    <SafeAreaProvider>
      {fontsLoaded ? (
        <Main />
      ) : (
        <View style={{ flex: 1, backgroundColor: '#0B2F23', alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={LIGHT.gold} />
        </View>
      )}
    </SafeAreaProvider>
  );
}

function Main() {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  // a second, small player for single ayahs (Mishary) from the reader and the verse of the day
  const ayahPlayer = useAudioPlayer(null, { updateInterval: 250 });
  const ayahStatus = useAudioPlayerStatus(ayahPlayer);
  // a third player for the long tafseer recordings (Tafseer audio screen)
  const tafPlayer = useAudioPlayer(null, { updateInterval: 500 });
  const tafStatus = useAudioPlayerStatus(tafPlayer);
  const tafActive = useRef(false); // the tafseer player holds the lock-screen controls
  const scheme = useColorScheme();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<Record<string, boolean>>({});
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set());
  const [screenKey, setScreenKey] = useState(0);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [duaFavs, setDuaFavs] = useState<string[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [view, setView] = useState<Screen>('list');
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [noteDraft, setNoteDraft] = useState<NoteDraft>(null);
  const [today, setToday] = useState(() => new Date());
  const [sleep, setSleepState] = useState<Sleep>({ kind: 'off' });
  const [sleepLeft, setSleepLeft] = useState(0);
  const [repeat, setRepeat] = useState(false);
  const [streakData, setStreakData] = useState<StreakData>(() => emptyStreak());
  const [reminderBlocked, setReminderBlocked] = useState(false);
  const [intro, setIntro] = useState(false);
  const [reading, setReadingState] = useState<ReadState>(DEFAULT_READ);
  const [readTarget, setReadTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [ayahSheet, setAyahSheet] = useState<{ surah: number; ayah: number } | null>(null);
  const [ayahQueue, setAyahQueue] = useState<{ surah: number; list: number[]; i: number; range: string } | null>(null);
  // Arabic-only reciter: the part is played ayah by ayah (list of ayah numbers, i = the one playing)
  const [arabic, setArabic] = useState<{ list: number[]; i: number } | null>(null);
  const [listened, setListened] = useState<Set<string>>(new Set());
  const [upNext, setUpNext] = useState<{ i: number; at: number } | null>(null);
  const [reciterSheet, setReciterSheet] = useState(false);
  const [shareItem, setShareItem] = useState<ShareItem | null>(null);
  const [prayer, setPrayerState] = useState<PrayerSettings>(DEFAULT_PRAYER);

  const pendingSeek = useRef<number | null>(null);
  const lastSaved = useRef(0);
  const askedNotif = useRef(false);
  const speedRef = useRef(1);
  const lockScreenOn = useRef(false);
  const lockMeta = useRef({ title: 'Quran Safar', artist: '', albumTitle: 'Quran Safar' });
  // register lock-screen controls once, when something plays; afterwards only change the title
  const ensureLockScreen = useCallback(() => {
    if (tafActive.current) {
      // the Quran is starting: stop the tafseer and take the lock-screen controls back
      safe('taf-pause', () => tafPlayer.pause());
      tafActive.current = false;
      lockScreenOn.current = false;
    }
    if (lockScreenOn.current) return void safe('lockscreen-update', () => player.updateLockScreenMetadata(lockMeta.current));
    lockScreenOn.current =
      safe('lockscreen', () => {
        player.setActiveForLockScreen(true, lockMeta.current, {
          showSeekBackward: true,
          showSeekForward: true,
          seekBackwardIntervalSeconds: SKIP_SECONDS,
          seekForwardIntervalSeconds: SKIP_SECONDS,
        });
        return true;
      }) ?? false;
  }, [player, tafPlayer]);
  // the last surah, prepared a moment after the app opens (see startup)
  const startupLoad = useRef<((autoplay: boolean) => void) | null>(null);
  const runStartupLoad = (autoplay: boolean) => {
    const f = startupLoad.current;
    startupLoad.current = null;
    f?.(autoplay);
  };
  // Play was tapped and the sound has not started yet (shows a small loading circle on the Play button)
  const [wantPlay, setWantPlay] = useState(false);
  speedRef.current = settings.speed;
  const reciter = isArabic(settings.reciter) ? settings.reciter : URDU;
  const reciterRef = useRef(reciter);
  reciterRef.current = reciter;
  const viewRef = useRef<Screen>('list');

  const dark = settings.theme === 'system' ? scheme === 'dark' : settings.theme === 'dark';
  const t = dark ? DARK : LIGHT;
  const track = index != null ? tracks[index] : null;

  // ---- tracks grouped by surah ----
  const groups = useMemo<SurahGroup[]>(() => {
    const by: Record<number, SurahGroup> = {};
    tracks.forEach((tr, i) => {
      (by[tr.surah] ??= { info: surahInfo(tr.surah), parts: [] }).parts.push({ track: tr, i });
    });
    return SURAHS.map((s) => by[s.n]).filter(Boolean);
  }, [tracks]);

  const partsPerSurah = useMemo(() => {
    const m: Record<number, number> = {};
    tracks.forEach((tr) => (m[tr.surah] = (m[tr.surah] ?? 0) + 1));
    return m;
  }, [tracks]);

  const label = useCallback(
    (tr: Track) => `${surahInfo(tr.surah).name}${partsPerSurah[tr.surah] > 1 ? ` · Part ${tr.part}` : ''}`,
    [partsPerSurah],
  );
  const ayahText = (tr: Track) => tr.ayahs.replace(/(\d)\s*-\s*(\d)/, '$1–$2');

  const applySpeed = useCallback(() => {
    safe('speed', () => {
      player.shouldCorrectPitch = true;
      player.setPlaybackRate(speedRef.current);
    });
  }, [player]);

  // ---- load a track (optionally start at a position / autoplay) ----
  const arPosRef = useRef<ArPos | null>(null);
  const saveArPos = (trackId: string, ayah: number) => {
    arPosRef.current = { trackId, ayah };
    AsyncStorage.setItem(KEY_AR_POS, JSON.stringify(arPosRef.current)).catch(() => {});
  };
  const ayahsStart = (tr: Track, startAyah?: number) =>
    startAyah ?? partRange(tr.ayahs, surahInfo(tr.surah).ayahs).from;

  // iPhone: play an ayah file from the phone when it was fetched in advance; fetch the one after it
  const IOS = Platform.OS === 'ios';
  const ayahUri = (url: string, nextUrl?: string) => {
    if (!IOS) return url;
    if (nextUrl) prefetchUrl(nextUrl);
    return cachedUrl(url) ?? url;
  };
  // iPhone: once the app has settled, read the Quran text and the tafseer in the background, so the reading page,
  // ayah options and tafseer open at once later (the Urdu tafseer file is large).
  useEffect(() => {
    if (!IOS) return;
    const id = setTimeout(() => {
      loadQuran()
        .then(() => loadTafseer())
        .catch(() => {});
    }, 6000);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const iosLoad = useRef(0);
  const loadTrack = useCallback(
    (list: Track[], i: number, startAt = 0, autoplay = true, startAyah?: number) => {
      const tr = list[i];
      if (!tr) return;
      startupLoad.current = null; // a surah chosen now replaces the one waiting to be prepared at startup
      const token = ++iosLoad.current; // a newer choice cancels an iPhone part still being fetched
      setIndex(i);
      setUpNext(null);
      lastSaved.current = Date.now();
      const rec = reciterRef.current;
      if (rec !== URDU) {
        // Arabic reciter: play this part's ayahs one file at a time
        const { from, to } = partRange(tr.ayahs, surahInfo(tr.surah).ayahs);
        const ayahs = Array.from({ length: to - from + 1 }, (_, k) => from + k);
        const k = startAyah != null ? Math.max(0, ayahs.indexOf(startAyah)) : 0;
        setArabic({ list: ayahs, i: k });
        pendingSeek.current = null;
        safe('replace', () =>
          player.replace({ uri: ayahUri(ayahAudioUrl(tr.surah, ayahs[k], rec), k + 1 < ayahs.length ? ayahAudioUrl(tr.surah, ayahs[k + 1], rec) : undefined) }),
        );
      } else {
        setArabic(null);
        pendingSeek.current = startAt > 1 ? startAt : null;
        if (Platform.OS === 'ios' && !fileSaved(tr)) {
          safe('pause', () => player.pause());
          cachedSource(tr)
            .then((uri) => {
              if (token !== iosLoad.current) return;
              safe('replace', () => player.replace({ uri }));
              applySpeed();
              if (autoplay) safe('play', () => player.play());
              if (list[i + 1]) prefetchTrack(list[i + 1]);
            })
            .catch((e) => {
              if (token !== iosLoad.current) return;
              recordError('ios-fetch', e);
              setWantPlay(false);
              Alert.alert('Could not load this part', 'Please check the internet connection and try again.');
            });
        } else safe('replace', () => player.replace(sourceFor(tr)));
      }
      safe('volume', () => (player.volume = 1));
      applySpeed();
      lockMeta.current = { title: label(tr), artist: reciterLabel(rec), albumTitle: 'Quran Safar' };
      // lock-screen controls are set up only when something actually plays (not when the app opens)
      if (autoplay || lockScreenOn.current) ensureLockScreen();
      if (autoplay) {
        setWantPlay(true);
        if (!(Platform.OS === 'ios' && rec === URDU && !fileSaved(tr))) safe('play', () => player.play());
      }
      if (rec === URDU) saveProgress(tr.id, startAt).catch(() => {});
      else saveArPos(tr.id, ayahsStart(tr, startAyah));
    },
    [player, label, applySpeed, ensureLockScreen],
  );

  // ---- startup: show the saved surah list at once, refresh it quietly in the background ----
  const tracksRef = useRef<Track[]>([]);
  const indexRef = useRef<number | null>(null);
  tracksRef.current = tracks;
  indexRef.current = index;

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch((e) => recordError('audio-mode', e));

    const showList = async (list: Track[]) => {
      setTracks(list);
      setError(null);
      setDownloaded(downloadedIds(list));
      const [p, ap] = await Promise.all([
        loadProgress(),
        AsyncStorage.getItem(KEY_AR_POS)
          .then((v) => (v ? (JSON.parse(v) as ArPos) : null))
          .catch(() => null),
      ]);
      arPosRef.current = ap;
      // Get the last surah ready to continue, but only once the screen is up and the app has settled,
      // so opening the app stays smooth. Tapping Play before that prepares it at once.
      let ready: ((autoplay: boolean) => void) | null = null;
      let at = -1;
      if (reciterRef.current !== URDU && ap) {
        // an Arabic reciter: continue from the ayah you were on
        at = list.findIndex((x) => x.id === ap.trackId);
        if (at >= 0) ready = (play) => loadTrack(list, at, 0, play, ap.ayah);
      }
      if (!ready && p) {
        at = list.findIndex((x) => x.id === p.trackId);
        if (at >= 0) ready = (play) => loadTrack(list, at, p.position, play);
      }
      if (ready) {
        setIndex(at); // shows "Continue listening" straight away
        startupLoad.current = ready;
        setTimeout(() => runStartupLoad(false), 2000);
      }
    };

    // a newer list from the internet: swap it in without disturbing what is playing
    const swapIn = (fresh: Track[]) => {
      const old = tracksRef.current;
      if (JSON.stringify(old) === JSON.stringify(fresh)) return;
      const curId = indexRef.current != null ? old[indexRef.current]?.id : undefined;
      setTracks(fresh);
      setDownloaded(downloadedIds(fresh));
      if (curId) {
        const ni = fresh.findIndex((x) => x.id === curId);
        setIndex(ni >= 0 ? ni : null);
      }
    };

    (async () => {
      const [s, b, n, f, cached, st, seenIntro] = await Promise.all([
        loadSettings(),
        loadBookmarks(),
        loadNotes(),
        loadDuaFavs(),
        loadCachedTracks(),
        loadStreak(),
        AsyncStorage.getItem(KEY_INTRO).catch(() => '1'),
      ]);
      loadReading().then(setReadingState);
      AsyncStorage.getItem(KEY_LISTENED)
        .then((v) => v && setListened(new Set(JSON.parse(v))))
        .catch(() => {});
      AsyncStorage.getItem(PRAYER_KEY)
        .then((v) => v && setPrayerState({ ...DEFAULT_PRAYER, ...JSON.parse(v) }))
        .catch(() => {});
      setStreakData(st);
      // keeps the next two weeks of reminders scheduled: once a day is enough, and not while the app is opening
      setTimeout(() => {
        const day = new Date().toDateString();
        AsyncStorage.getItem(KEY_REMINDERS_DAY)
          .then((d) => {
            if (d === day) return;
            refreshReminders(st);
            AsyncStorage.setItem(KEY_REMINDERS_DAY, day).catch(() => {});
          })
          .catch(() => {});
      }, 5000);
      if (!seenIntro) setIntro(true);
      setSettings(s);
      speedRef.current = s.speed;
      reciterRef.current = isArabic(s.reciter) ? s.reciter : URDU;
      setBookmarks(b);
      setNotes(n);
      setDuaFavs(f);

      if (cached) {
        await showList(cached);
        fetchTracks(10000)
          .then(swapIn)
          .catch(() => {}); // offline or slow: keep the saved list
      } else {
        try {
          await showList(await fetchTracks(20000));
        } catch {
          setError('Could not load the surah list. Please connect to the internet once and open the app again.');
        }
      }

      takeLastCrash().then((c) => {
        if (!c || c.where === 'qibla') return; // location being off is not a problem with the app
        const details = `Quran Safar problem report\n${c.at}\n${c.where}: ${c.message}\n${c.stack}`;
        Alert.alert(
          'The app had a problem last time',
          'It has been recovered. You can send the details so it can be fixed.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Share details', onPress: () => Share.share({ message: details }).catch(() => {}) },
          ],
        );
      });
    })().catch((e) => recordError('startup', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- once loaded, jump to the saved position and re-apply the speed ----
  useEffect(() => {
    if (!status.isLoaded) return;
    applySpeed();
    if (pendingSeek.current != null) {
      const to = pendingSeek.current;
      pendingSeek.current = null;
      safe('seek', () => player.seekTo(to)?.catch?.(() => {}));
    }
  }, [status.isLoaded, player, applySpeed]);

  // ---- save the position every 5 s while playing, and on pause ----
  useEffect(() => {
    if (!track || arabic || pendingSeek.current != null || !status.isLoaded) return;
    const now = Date.now();
    if (!status.playing || now - lastSaved.current > 5000) {
      lastSaved.current = now;
      saveProgress(track.id, status.currentTime).catch(() => {});
    }
  }, [status.currentTime, status.playing, status.isLoaded, track, arabic]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && track && !arabic && status.isLoaded && pendingSeek.current == null)
        safe('appstate', () => saveProgress(track.id, player.currentTime).catch(() => {}));
    });
    return () => sub.remove();
  }, [track, player, status.isLoaded, arabic]);

  // ---- daily streak: counts by itself, nothing to tap ----
  const creditStreak = (secs: number) =>
    setStreakData((s) => {
      const now = new Date();
      const wasDone = doneToday(s, now);
      const next = addListening(s, secs, now);
      saveStreak(next);
      if (!wasDone && doneToday(next, now)) refreshReminders(next); // today is done: skip today's reminder
      return next;
    });
  // listening (the main player, a single ayah or a dua) or reading the Quran with the app open
  const ayahBusy = !!ayahQueue && (ayahStatus.playing || ayahStatus.isBuffering);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setAppActive(st === 'active'));
    return () => sub.remove();
  }, []);
  const readingNow = view === 'read' && appActive;
  const counting = status.playing || ayahBusy || readingNow || tafStatus.playing;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => creditStreak(STREAK_TICK), STREAK_TICK * 1000);
    return () => clearInterval(id);
  }, [counting]); // eslint-disable-line react-hooks/exhaustive-deps

  const setReminder = async (patch: Partial<Reminder>) => {
    let p = patch;
    if (patch.on) {
      const ok = await askReminderPermission();
      setReminderBlocked(!ok);
      if (!ok) p = { ...patch, on: false };
    } else if (patch.on === false) setReminderBlocked(false);
    setStreakData((s) => {
      const next = { ...s, reminder: { ...s.reminder, ...p } };
      saveStreak(next);
      refreshReminders(next);
      return next;
    });
  };

  // ---- reading the Quran ----
  const setReading = (patch: Partial<ReadState>) =>
    setReadingState((r) => {
      const next = { ...r, ...patch };
      saveReading(next);
      return next;
    });
  const lastReadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveLastRead = (surah: number, ayah: number) => {
    if (lastReadTimer.current) clearTimeout(lastReadTimer.current);
    lastReadTimer.current = setTimeout(() => setReading({ lastRead: { surah, ayah, at: Date.now() } }), 800);
  };
  const [bookTarget, setBookTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const openBook = (surah?: number, ayah = 1) => {
    setAyahSheet(null);
    setBookTarget(surah ? { surah, ayah } : null);
    setView('book');
  };
  const openReader = (surah: number, ayah = 1) => {
    setAyahSheet(null);
    setReadTarget({ surah, ayah });
    setView('read');
  };
  const toggleAyahMark = (key: string) =>
    setReading({ marks: reading.marks.includes(key) ? reading.marks.filter((k) => k !== key) : [...reading.marks, key] });
  const toggleFavSurah = (n: number) =>
    setReading({ favs: reading.favs.includes(n) ? reading.favs.filter((k) => k !== n) : [...reading.favs, n] });
  const hideVerseOfDay = () => setReading({ votdHidden: `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}` });

  // single-ayah audio: plays the queued ayahs one after another, then stops
  const stopAyah = () => {
    // with an Arabic reciter the "ayah playing" is the main player; stop that instead
    if (!ayahQueue && arabic) return void safe('pause', () => player.pause());
    setAyahQueue(null);
    safe('ayah-stop', () => ayahPlayer.pause());
  };
  const playAyahs = (surah: number, from: number, to: number, rangeId?: string) => {
    if (status.playing) safe('pause-for-ayah', () => player.pause());
    if (tafStatus.playing) safe('taf-pause-for-ayah', () => tafPlayer.pause());
    const list = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    setAyahQueue({ surah, list, i: 0, range: rangeId ?? `${surah}:${from}` });
    safe('ayah-play', () => {
      const r = reciter === URDU ? undefined : reciter;
      ayahPlayer.replace({ uri: ayahUri(ayahAudioUrl(surah, from, r), from < to ? ayahAudioUrl(surah, from + 1, r) : undefined) });
      ayahPlayer.play();
    });
  };
  useEffect(() => {
    if (!ayahQueue || !ayahStatus.didJustFinish) return;
    const n = ayahQueue.i + 1;
    if (n >= ayahQueue.list.length) return setAyahQueue(null);
    setAyahQueue({ ...ayahQueue, i: n });
    safe('ayah-next', () => {
      const r = reciter === URDU ? undefined : reciter;
      const nx = ayahQueue.list[n + 1];
      ayahPlayer.replace({
        uri: ayahUri(ayahAudioUrl(ayahQueue.surah, ayahQueue.list[n], r), nx ? ayahAudioUrl(ayahQueue.surah, nx, r) : undefined),
      });
      ayahPlayer.play();
    });
  }, [ayahStatus.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps
  const arabicAyah = arabic && track ? arabic.list[arabic.i] : null;
  // the main player wins: if it is playing, a single-ayah queue left over (e.g. one that failed to load) is dropped
  const mainBusy = status.playing || status.isBuffering;
  useEffect(() => {
    if (status.playing && ayahQueue) {
      setAyahQueue(null);
      safe('ayah-stop', () => ayahPlayer.pause());
    }
  }, [status.playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // the loading circle on Play: off once the sound starts, and never longer than 25 s (e.g. no internet)
  useEffect(() => {
    if (status.playing) return setWantPlay(false);
    if (!wantPlay) return;
    const id = setTimeout(() => setWantPlay(false), 25000);
    return () => clearTimeout(id);
  }, [status.playing, wantPlay]);
  const ayahPlaying =
    track && arabicAyah != null && mainBusy
      ? ayahKey(track.surah, arabicAyah)
      : ayahQueue
        ? ayahKey(ayahQueue.surah, ayahQueue.list[ayahQueue.i])
        : null;

  const closeIntro = () => {
    setIntro(false);
    AsyncStorage.setItem(KEY_INTRO, '1').catch(() => {});
  };

  // ---- when a part ends: repeat it, stop for the sleep timer, or continue ----
  const markListened = (id: string) =>
    setListened((l) => {
      if (l.has(id)) return l;
      const next = new Set(l).add(id);
      AsyncStorage.setItem(KEY_LISTENED, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  useEffect(() => {
    if (!status.didJustFinish || index == null) return;
    if (sleepCheck()) return; // the sleep timer ran out: stop here, don't go on to the next ayah or part
    const tr = tracks[index];
    // Arabic reciter: go on to the next ayah of this part
    if (arabic && arabic.i + 1 < arabic.list.length) {
      const k = arabic.i + 1;
      setArabic({ ...arabic, i: k });
      saveArPos(tr.id, arabic.list[k]);
      safe('ayah-next', () => {
        player.replace({
          uri: ayahUri(
            ayahAudioUrl(tr.surah, arabic.list[k], reciter),
            k + 1 < arabic.list.length ? ayahAudioUrl(tr.surah, arabic.list[k + 1], reciter) : undefined,
          ),
        });
        applySpeed();
        player.play();
      });
      return;
    }
    markListened(tr.id);
    if (repeat) {
      if (arabic) loadTrack(tracks, index, 0, true);
      else
        safe('repeat', () => {
          player.seekTo(0)?.catch?.(() => {});
          player.play();
        });
    } else if (sleep.kind === 'end') {
      setSleepState({ kind: 'off' });
      if (index + 1 < tracks.length) loadTrack(tracks, index + 1, 0, false);
      else saveProgress(tr.id, 0);
    } else if (index + 1 < tracks.length) {
      // carry straight on to the next part, with no pause or question (testers asked for this)
      loadTrack(tracks, index + 1, 0, true);
    } else saveProgress(tr.id, 0);
  }, [status.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps

  // the "Up next" countdown
  const [, setTickNow] = useState(0);
  useEffect(() => {
    if (!upNext) return;
    const id = setInterval(() => {
      if (Date.now() >= upNext.at) {
        clearInterval(id);
        loadTrack(tracksRef.current, upNext.i, 0, true);
      } else setTickNow(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [upNext, loadTrack]);
  const upNextLeft = upNext ? Math.max(0, Math.ceil((upNext.at - Date.now()) / 1000)) : 0;

  // ---- sleep timer: count down, fade out over the last 10 s, then pause ----
  // The phone pauses the app's own clock (setInterval) when the screen is locked, so the check also runs on
  // every progress update of the players, which keep coming while audio plays in the background.
  // When the time is up, every player stops: the recitation, a single ayah and the tafseer audio.
  const sleepRef = useRef(sleep);
  sleepRef.current = sleep;
  const sleepCheck = useCallback(() => {
    const sl = sleepRef.current;
    if (sl.kind !== 'minutes') return false;
    const left = Math.max(0, (sl.endsAt - Date.now()) / 1000);
    setSleepLeft(left);
    if (left <= 0) {
      sleepRef.current = { kind: 'off' };
      safe('sleep-stop', () => {
        player.pause();
        player.volume = 1;
      });
      safe('sleep-stop-ayah', () => ayahPlayer.pause());
      safe('sleep-stop-taf', () => tafPlayer.pause());
      setSleepState({ kind: 'off' });
      return true;
    }
    const v = left <= FADE_SECONDS ? left / FADE_SECONDS : 1;
    safe('sleep-fade', () => {
      if (player.volume !== v) player.volume = v;
    });
    safe('sleep-fade-taf', () => {
      if (left <= FADE_SECONDS) tafPlayer.volume = v;
    });
    return false;
  }, [player, ayahPlayer, tafPlayer]);
  useEffect(() => {
    if (sleep.kind !== 'minutes') return;
    sleepCheck();
    const id = setInterval(sleepCheck, 1000);
    return () => clearInterval(id);
  }, [sleep, sleepCheck]);
  // progress updates from the players (these arrive even with the screen locked)
  useEffect(() => {
    if (sleepRef.current.kind === 'minutes') sleepCheck();
  }, [status.currentTime, ayahStatus.currentTime, tafStatus.currentTime, status.didJustFinish, sleepCheck]);

  const setSleep = (choice: 'off' | 'end' | number) => {
    safe('volume', () => (player.volume = 1));
    safe('taf-volume', () => (tafPlayer.volume = 1));
    if (choice === 'off') setSleepState({ kind: 'off' });
    else if (choice === 'end') setSleepState({ kind: 'end' });
    else {
      setSleepLeft(choice * 60);
      setSleepState({ kind: 'minutes', minutes: choice, endsAt: Date.now() + choice * 60_000 });
    }
  };

  // ---- Android back button: close sheets first, then go back to the list ----
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (shareItem) return setShareItem(null), true;
      if (reciterSheet) return setReciterSheet(false), true;
      if (menu) return setMenu(false), true;
      if (noteDraft) return setNoteDraft(null), true;
      if (ayahSheet) return setAyahSheet(null), true;
      if (sheet) return setSheet(false), true;
      if (view === 'read' || view === 'book') return setView('readhome'), true;
      if (view === 'tafseer') return setView(tafFrom.current), true;
      if (view !== 'list') return setView('list'), true;
      return false;
    });
    return () => sub.remove();
  }, [menu, noteDraft, ayahSheet, sheet, view, reciterSheet, shareItem]);

  viewRef.current = view;

  // ---- tafseer audio (Ibn Kathir, one long recording per surah) ----
  const [tafNow, setTafNow] = useState<TafseerFile | null>(null);
  const [tafPos, setTafPos] = useState<TafseerPos>({ last: null, pos: {} });
  const tafPosRef = useRef(tafPos);
  const [tafSpeed, setTafSpeedState] = useState(1);
  const [tafWant, setTafWant] = useState(false);
  const [tafFocus, setTafFocus] = useState<number | null>(null);
  const tafFrom = useRef<Screen>('list');
  const tafSeekTo = useRef<number | null>(null);
  const tafSaved = useRef(0);
  useEffect(() => {
    loadTafseerPos().then((p) => {
      tafPosRef.current = p;
      setTafPos(p);
    });
  }, []);
  const storeTafPos = (n: number, sec: number) => {
    const next = { last: n, pos: { ...tafPosRef.current.pos, [n]: Math.max(0, Math.floor(sec)) } };
    tafPosRef.current = next;
    setTafPos(next);
    saveTafseerPos(next);
  };
  const tafLock = (f: TafseerFile) =>
    safe('taf-lock', () => {
      tafPlayer.setActiveForLockScreen(
        true,
        { title: f.n ? `Tafseer: ${surahInfo(f.n).name}` : 'Tafseer: Introduction', artist: 'Tafseer Ibn Kathir (Urdu)', albumTitle: 'Quran Safar' },
        { showSeekBackward: true, showSeekForward: true, seekBackwardIntervalSeconds: SKIP_SECONDS, seekForwardIntervalSeconds: SKIP_SECONDS },
      );
      tafActive.current = true;
      lockScreenOn.current = false; // the Quran player registers again when it next plays
    });
  const stopQuranForTafseer = () => {
    if (ayahQueue) stopAyah();
    startupLoad.current = null;
    setWantPlay(false);
    if (status.playing) safe('pause-for-tafseer', () => player.pause());
  };
  const playTafseer = (f: TafseerFile) => {
    if (tafNow?.n === f.n && tafStatus.isLoaded) return tafToggle();
    stopQuranForTafseer();
    if (tafNow && tafStatus.isLoaded) storeTafPos(tafNow.n, tafStatus.currentTime);
    setTafNow(f);
    const at = tafPosRef.current.pos[f.n] ?? 0;
    tafSeekTo.current = at > 5 ? at : null;
    safe('taf-replace', () => tafPlayer.replace({ uri: tafseerUrl(f) }));
    safe('taf-speed', () => {
      tafPlayer.shouldCorrectPitch = true;
      tafPlayer.setPlaybackRate(tafSpeed);
    });
    tafLock(f);
    setTafWant(true);
    safe('taf-play', () => tafPlayer.play());
    storeTafPos(f.n, at);
  };
  const tafToggle = () => {
    if (!tafNow) return;
    if (tafStatus.playing || tafWant) {
      setTafWant(false);
      safe('taf-pause', () => tafPlayer.pause());
      if (tafStatus.isLoaded) storeTafPos(tafNow.n, tafStatus.currentTime);
    } else {
      stopQuranForTafseer();
      if (!tafActive.current) tafLock(tafNow);
      setTafWant(true);
      safe('taf-play', () => tafPlayer.play());
    }
  };
  const tafSkip = (d: number) => {
    if (!tafStatus.isLoaded) return;
    const to = Math.min(Math.max(0, tafStatus.currentTime + d), Math.max(0, (tafStatus.duration || Infinity) - 1));
    safe('taf-skip', () => tafPlayer.seekTo(to)?.catch?.(() => {}));
  };
  const tafSeek = (sec: number) => {
    if (!tafStatus.isLoaded) return;
    safe('taf-seek', () => tafPlayer.seekTo(Math.max(0, sec))?.catch?.(() => {}));
    if (tafNow) storeTafPos(tafNow.n, sec);
  };
  const setTafSpeed = (r: number) => {
    setTafSpeedState(r);
    safe('taf-speed', () => {
      tafPlayer.shouldCorrectPitch = true;
      tafPlayer.setPlaybackRate(r);
    });
  };
  // continue where you stopped, once the recording has loaded
  useEffect(() => {
    if (!tafStatus.isLoaded || tafSeekTo.current == null) return;
    const at = tafSeekTo.current;
    tafSeekTo.current = null;
    safe('taf-resume', () => tafPlayer.seekTo(at)?.catch?.(() => {}));
  }, [tafStatus.isLoaded, tafPlayer]);
  // loading circle; saving the place every 10 s; back to the start at the end
  useEffect(() => {
    if (tafStatus.playing) return setTafWant(false);
    if (!tafWant) return;
    const id = setTimeout(() => setTafWant(false), 25000);
    return () => clearTimeout(id);
  }, [tafStatus.playing, tafWant]);
  useEffect(() => {
    if (!tafNow || !tafStatus.playing || tafSeekTo.current != null) return;
    if (Date.now() - tafSaved.current > 10000) {
      tafSaved.current = Date.now();
      storeTafPos(tafNow.n, tafStatus.currentTime);
    }
  }, [tafStatus.currentTime]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tafNow && tafStatus.didJustFinish) storeTafPos(tafNow.n, 0);
  }, [tafStatus.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && tafNow && tafStatus.isLoaded && tafSeekTo.current == null) storeTafPos(tafNow.n, tafPlayer.currentTime);
    });
    return () => sub.remove();
  }, [tafNow, tafStatus.isLoaded, tafPlayer]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- keep the date fresh when the app comes back after midnight ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setToday(new Date()));
    return () => sub.remove();
  }, []);

  // ---- controls ----
  const ensureNotifPermission = () => {
    if (!askedNotif.current) {
      askedNotif.current = true;
      requestNotificationPermissionsAsync().catch(() => {});
    }
  };

  const playPause = () => {
    if (ayahQueue) stopAyah();
    ensureNotifPermission();
    if (startupLoad.current) return runStartupLoad(true); // tapped before the last surah was prepared
    if (upNext) return loadTrack(tracks, upNext.i, 0, true);
    if (!track) return void (tracks.length && loadTrack(tracks, 0));
    if (status.playing || wantPlay) {
      setWantPlay(false);
      safe('pause', () => player.pause());
    } else {
      ensureLockScreen();
      setWantPlay(true);
      safe('play', () => player.play());
    }
  };

  const skip = (delta: number) => {
    if (!track) return;
    if (arabic) return goAyah(delta < 0 ? -1 : 1);
    const d = status.duration || Infinity;
    safe('skip', () => player.seekTo(Math.min(Math.max(0, status.currentTime + delta), d - 0.5))?.catch?.(() => {}));
  };

  const goAyah = (delta: number) => {
    if (!track || !arabic) return;
    const k = arabic.i + delta;
    if (k < 0) return go(-1);
    if (k >= arabic.list.length) return go(1);
    loadTrack(tracks, index!, 0, true, arabic.list[k]);
  };

  const go = (delta: number) => {
    if (index == null) return;
    const n = index + delta;
    if (n >= 0 && n < tracks.length) loadTrack(tracks, n, 0, true);
  };

  const pick = (i: number) => {
    ensureNotifPermission();
    if (ayahQueue) stopAyah();
    if (startupLoad.current && i === index) runStartupLoad(true);
    else if (i === index) {
      if (!status.playing) {
        ensureLockScreen();
        setWantPlay(true);
        safe('play', () => player.play());
      }
    } else loadTrack(tracks, i, 0, true);
    setView('player');
  };

  // ---- downloads (kept in memory so the list doesn't check files on every redraw) ----
  const isDownloaded = useCallback((tr: Track) => downloaded.has(tr.id), [downloaded]);
  const markDownloaded = (id: string, on: boolean) =>
    setDownloaded((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleDownload = async (tr: Track) => {
    if (downloading[tr.id]) return;
    if (isDownloaded(tr)) {
      Alert.alert('Remove download?', `${label(tr)} will stream from the internet again.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            safe('remove', () => removeDownload(tr));
            markDownloaded(tr.id, false);
          },
        },
      ]);
      return;
    }
    setDownloading((d) => ({ ...d, [tr.id]: true }));
    try {
      await download(tr);
      markDownloaded(tr.id, true);
    } catch {
      Alert.alert('Download failed', 'Please check your internet connection and try again.');
    }
    setDownloading((d) => ({ ...d, [tr.id]: false }));
  };

  const downloadAll = () => {
    const todo = tracks.filter((x) => !isDownloaded(x));
    if (!todo.length) return Alert.alert('All surahs are already downloaded.');
    const size = formatMB(todo.reduce((s, x) => s + (x.bytes || 0), 0));
    Alert.alert('Download all for offline?', `${todo.length} files, about ${size}. Wi-Fi recommended.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Download',
        onPress: async () => {
          setBulk({ done: 0, total: todo.length });
          let failed = 0;
          for (let k = 0; k < todo.length; k++) {
            try {
              await download(todo[k]);
              markDownloaded(todo[k].id, true);
            } catch {
              failed++;
            }
            setBulk({ done: k + 1, total: todo.length });
          }
          setBulk(null);
          if (failed) Alert.alert(`${failed} files failed`, 'Tap the download button again to retry them.');
        },
      },
    ]);
  };

  // ---- lookups ----
  const indexById = useMemo(() => {
    const m: Record<string, number> = {};
    tracks.forEach((tr, i) => (m[tr.id] = i));
    return m;
  }, [tracks]);
  const trackById = (id: string) => (id in indexById ? { track: tracks[indexById[id]], i: indexById[id] } : null);
  const trackForAyah = (surah: number, ayah: number) =>
    tracks.findIndex((tr) => {
      if (tr.surah !== surah) return false;
      const m = tr.ayahs.match(/(\d+)\s*-\s*(\d+)/);
      return !m || (ayah >= +m[1] && ayah <= +m[2]);
    });

  const resume = (trackId: string, position: number) => {
    const i = indexById[trackId];
    if (i == null) return;
    ensureNotifPermission();
    if (i === index && status.isLoaded && !arabic) {
      safe('seek', () => player.seekTo(position)?.catch?.(() => {}));
      ensureLockScreen();
      setWantPlay(true);
      safe('play', () => player.play());
    } else loadTrack(tracks, i, position, true);
    setView('player');
  };

  // ---- bookmarks (with the exact time) ----
  const persistBookmarks = (next: Bookmark[]) => {
    setBookmarks(next);
    saveBookmarks(next).catch(() => {});
  };
  const isBookmarked = (id: string) => bookmarks.some((b) => b.trackId === id);
  const toggleBookmark = () => {
    if (!track) return;
    if (arabicAyah != null) return toggleAyahMark(ayahKey(track.surah, arabicAyah));
    if (isBookmarked(track.id)) persistBookmarks(bookmarks.filter((b) => b.trackId !== track.id));
    else persistBookmarks([...bookmarks, { trackId: track.id, position: Math.floor(status.currentTime || 0), savedAt: Date.now() }]);
  };
  const removeBookmark = (id: string) => persistBookmarks(bookmarks.filter((b) => b.trackId !== id));

  // ---- notes ----
  const persistNotes = (next: Note[]) => {
    setNotes(next);
    saveNotes(next).catch(() => {});
  };
  const saveNote = (text: string, link: { trackId: string; position: number } | null, existing: Note | null, ayah?: string) => {
    const now = Date.now();
    if (existing)
      persistNotes(notes.map((n) => (n.id === existing.id ? { ...n, text, trackId: link?.trackId ?? null, position: link?.position ?? 0, ayah: ayah ?? n.ayah, updatedAt: now } : n)));
    else
      persistNotes([
        ...notes,
        { id: `${now}-${Math.random().toString(36).slice(2, 7)}`, text, trackId: link?.trackId ?? null, position: link?.position ?? 0, ...(ayah ? { ayah } : {}), createdAt: now, updatedAt: now },
      ]);
    setNoteDraft(null);
  };
  const deleteNote = (id: string) => persistNotes(notes.filter((n) => n.id !== id));

  // ---- dua favourites ----
  const toggleDuaFav = (id: string) =>
    setDuaFavs((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      saveDuaFavs(next).catch(() => {});
      return next;
    });

  // ---- dates ----
  const hijri = toHijri(today, settings.hijriOffset);
  const gregorianText = `${DAYS[today.getDay()]}, ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}`;
  const hijriText = hijri ? `${hijri.day} ${HIJRI_MONTHS[hijri.month - 1]} ${hijri.year} AH` : '';
  const hijriArabic = hijri ? `${arabicNumber(hijri.day)} ${HIJRI_MONTHS_AR[hijri.month - 1]}` : '';
  const adjustHijri = () => {
    const o = settings.hijriOffset;
    const setOffset = (v: number) => updateSettings({ hijriOffset: Math.max(-2, Math.min(2, v)) });
    Alert.alert(
      'Adjust Islamic date',
      `The Islamic date can differ by a day where you live because of moon sighting.\n\nCurrent adjustment: ${o > 0 ? '+' : ''}${o} day${Math.abs(o) === 1 ? '' : 's'}`,
      [
        { text: '−1 day', onPress: () => setOffset(o - 1) },
        { text: 'Reset', onPress: () => setOffset(0) },
        { text: '+1 day', onPress: () => setOffset(o + 1) },
      ],
      { cancelable: true },
    );
  };

  const updateSettings = (patch: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });

  const setReciter = (id: string) => {
    const rec = isArabic(id) ? id : URDU;
    setReciterSheet(false);
    if (rec === reciter) return;
    reciterRef.current = rec;
    updateSettings({ reciter: rec });
    if (index != null) {
      const wasPlaying = status.playing;
      const tr = tracks[index];
      if (rec === URDU) {
        // back to Urdu: continue from your Urdu place in this part, if you had one
        loadProgress()
          .then((p) => loadTrack(tracks, index, p && p.trackId === tr.id ? p.position : 0, wasPlaying))
          .catch(() => loadTrack(tracks, index, 0, wasPlaying));
      } else {
        // another Arabic reciter keeps the same ayah; coming from Urdu, continue from your last Arabic ayah in this part
        const ap = arPosRef.current;
        const ayah = arabicAyah ?? (ap && ap.trackId === tr.id ? ap.ayah : undefined);
        if (reciter === URDU && status.isLoaded && !arabic) saveProgress(tr.id, status.currentTime).catch(() => {});
        loadTrack(tracks, index, 0, wasPlaying, ayah);
      }
    }
  };

  const setPrayer = (patch: Partial<PrayerSettings>) =>
    setPrayerState((p) => {
      const next = { ...p, ...patch };
      AsyncStorage.setItem(PRAYER_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });

  const setSpeed = (speed: number) => {
    speedRef.current = speed;
    updateSettings({ speed });
    applySpeed();
  };

  const nowS = new Date();
  const streakNow = rollDay(streakData, nowS);
  const streakInfo = {
    current: currentStreak(streakNow, nowS),
    best: Math.max(streakNow.best, currentStreak(streakNow, nowS)),
    doneToday: doneToday(streakNow, nowS),
    todaySecs: streakNow.todaySecs,
    week: lastWeek(streakNow, nowS),
    reminder: streakNow.reminder,
  };

  const app: AppCtx = {
    t,
    tracks,
    groups,
    index,
    track,
    playing: status.playing,
    currentTime: status.currentTime,
    duration: status.duration,
    arabicPos: arabic ? { i: arabic.i, n: arabic.list.length, ayah: arabic.list[arabic.i] } : null,
    goAyah: (k) => track && arabic && k >= 0 && k < arabic.list.length && loadTrack(tracks, index!, 0, true, arabic.list[k]),
    reciter,
    reciterName: reciterLabel(reciter),
    setReciter,
    openReciters: () => setReciterSheet(true),
    listened,
    upNext: upNext ? { track: tracks[upNext.i], left: upNextLeft } : null,
    playUpNext: () => upNext && loadTrack(tracks, upNext.i, 0, true),
    cancelUpNext: () => {
      if (!upNext) return;
      loadTrack(tracks, upNext.i, 0, false);
    },
    prayer,
    setPrayer,
    buffering: status.isBuffering,
    waiting: wantPlay && !status.playing,
    label,
    partLabel: (tr) => `Part ${tr.part}`,
    ayahText,
    pick,
    playPause,
    skip,
    go,
    seek: (sec) => void safe('seek', () => player.seekTo(sec)?.catch?.(() => {})),
    isDownloaded,
    downloading,
    toggleDownload,
    downloadAll,
    bulk,
    trackById,
    trackForAyah,
    resume,
    bookmarks,
    isBookmarked: (id) => (arabicAyah != null && track && id === track.id ? reading.marks.includes(ayahKey(track.surah, arabicAyah)) : isBookmarked(id)),
    toggleBookmark,
    removeBookmark,
    notes,
    openNoteEditor: (note) => setNoteDraft({ note }),
    deleteNote,
    duaFavs,
    toggleDuaFav,
    reading,
    setReading,
    saveLastRead,
    readTarget,
    openReader,
    playSurahFromReader: (surah) => {
      const ayah = reading.lastRead?.surah === surah ? reading.lastRead.ayah : 1;
      const i = trackForAyah(surah, ayah);
      if (i < 0) return;
      if (reciter !== URDU) {
        // Arabic reciter: start at the ayah on screen and stay in the reader, which follows along
        if (ayahQueue) stopAyah();
        ensureNotifPermission();
        loadTrack(tracks, i, 0, true, ayah);
      } else pick(i);
    },
    ayahSheet,
    openAyah: (surah, ayah) => setAyahSheet({ surah, ayah }),
    closeAyah: () => setAyahSheet(null),
    playAyahs,
    stopAyah,
    ayahPlaying,
    ayahRange: ayahQueue?.range ?? null,
    openAyahNote: (key) => {
      setAyahSheet(null);
      if (IOS) setTimeout(() => setNoteDraft({ note: null, ayah: key }), 350);
      else setNoteDraft({ note: null, ayah: key });
    },
    toggleAyahMark,
    toggleFavSurah,
    bookTarget,
    openBook,
    hideVerseOfDay,
    today,
    duaLang: settings.duaLang ?? 'both',
    setDuaLang: (duaLang) => updateSettings({ duaLang }),
    gregorianText,
    hijriText,
    hijriArabic,
    adjustHijri,
    speed: settings.speed,
    setSpeed,
    toggleTheme: () => updateSettings({ theme: dark ? 'light' : 'dark' }),
    sleep,
    sleepLeft,
    setSleep,
    repeat,
    toggleRepeat: () => setRepeat((r) => !r),
    streak: streakInfo,
    setReminder: (patch) => void setReminder(patch),
    markStreakDay: () => creditStreak(GOAL_SECONDS),
    openShare: (item) => (setAyahSheet(null), setShareItem(item)),
    reminderBlocked,
    openIntro: () => setIntro(true),
    view,
    navigate: (v) => setView(v),
    taf: {
      now: tafNow,
      playing: tafStatus.playing,
      waiting: tafWant && !tafStatus.playing,
      time: tafSeekTo.current ?? tafStatus.currentTime,
      duration: tafStatus.duration || tafNow?.secs || 0,
      speed: tafSpeed,
      pos: tafPos,
      focus: tafFocus,
    },
    playTafseer,
    tafToggle,
    tafSkip,
    tafSeek,
    setTafSpeed,
    openTafseerAudio: (n) => {
      if (view !== 'tafseer') tafFrom.current = view;
      setTafFocus(n ?? null);
      setView('tafseer');
    },
    closeTafseerAudio: () => setView(tafFrom.current),
    openMenu: () => setMenu(true),
    openPlayer: () => setView('player'),
    closePlayer: () => setView('list'),
    openSheet: () => setSheet(true),
    closeSheet: () => setSheet(false),
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={view === 'list' || view === 'about' || view === 'tasbeeh' || view === 'asma' || dark ? 'light' : 'dark'} />
      <ErrorBoundary
        key={screenKey}
        t={t}
        onReset={() => {
          setSheet(false);
          setView('list');
          setScreenKey((k) => k + 1);
        }}
      >
        {view === 'player' && track ? (
          <PlayerScreen app={app} />
        ) : view === 'qibla' ? (
          <QiblaScreen app={app} />
        ) : view === 'notes' ? (
          <NotesScreen app={app} />
        ) : view === 'saved' ? (
          <SavedScreen app={app} />
        ) : view === 'duas' ? (
          <DuasScreen app={app} />
        ) : view === 'feedback' ? (
          <FeedbackScreen app={app} />
        ) : view === 'about' ? (
          <AboutScreen app={app} />
        ) : view === 'readhome' ? (
          <ReadHomeScreen app={app} />
        ) : view === 'read' ? (
          <ReadSurahScreen app={app} />
        ) : view === 'tasbeeh' ? (
          <TasbeehScreen app={app} />
        ) : view === 'asma' ? (
          <AsmaScreen app={app} />
        ) : view === 'streak' ? (
          <StreakScreen app={app} />
        ) : view === 'prayer' ? (
          <PrayerScreen app={app} />
        ) : view === 'azkar' ? (
          <AzkarScreen app={app} />
        ) : view === 'book' ? (
          <MushafScreen app={app} />
        ) : view === 'tafseer' ? (
          <TafseerAudioScreen app={app} />
        ) : (
          <ListScreen app={app} error={error} />
        )}
        <SleepSheet app={app} visible={sheet} />
        <MoreSheet app={app} visible={menu} onClose={() => setMenu(false)} />
        <NoteEditor app={app} draft={noteDraft} onClose={() => setNoteDraft(null)} onSave={saveNote} />
        <IntroScreen visible={intro} onDone={closeIntro} />
        <AyahSheet app={app} />
        <ReciterSheet app={app} visible={reciterSheet} onClose={() => setReciterSheet(false)} />
        <ShareSheet t={t} item={shareItem} onClose={() => setShareItem(null)} />
      </ErrorBoundary>
    </View>
  );
}
