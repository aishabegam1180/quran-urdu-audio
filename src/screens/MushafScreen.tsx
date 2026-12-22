// Quran book view: the 15-line Indo-Pak pages (Qudratullah print, 610 pages), swiped right-to-left like the printed
// Quran. Every line keeps its printed words; the font size is fitted so the longest lines stay on one line.
// Tap a word to open that ayah's options (tafseer, bookmark, note, play). The ayah being recited is highlighted.
import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ayahOf, Book, BOOK_FONT, BOOK_PAGES, bookLoaded, BookLine, loadBook } from '../mushaf';
import { ayahIndex } from '../quran';
import { JUZ, surahInfo } from '../surahs';
import { FONTS, Theme } from '../theme';
import { AppCtx } from '../types';

const PAGES = Array.from({ length: BOOK_PAGES }, (_, i) => i);
// The first and last words of Al-Fatiha's ayah 1 are the bismillah, copied from the same text.
const bismillah = (b: Book) => b.words.slice(0, 4).join(' ');

function juzOf(k: number) {
  let j = 1;
  for (const z of JUZ) if (ayahIndex(z.surah, z.ayah) <= k) j = z.n;
  return j;
}

const Page = memo(function Page({
  b,
  p,
  t,
  w,
  h,
  playing,
  onWord,
}: {
  b: Book;
  p: number;
  t: Theme;
  w: number;
  h: number;
  playing: number; // ayah being recited (0–6235), or -1
  onWord: (k: number) => void;
}) {
  const lines = b.pages[p];
  const innerW = w - 24;
  const slot = h / 15;
  // one size for the page, smaller only for the few very long printed lines
  const base = Math.min((innerW * 0.95) / 20.2, slot / 1.85);
  return (
    <View style={{ width: w, height: h, paddingHorizontal: 12, justifyContent: lines.length < 15 ? 'center' : 'space-between' }}>
      {lines.map((l, n) => {
        if (l[0] === 's') {
          const info = surahInfo(l[1] as number);
          return (
            <View key={n} style={[styles.surahBox, { height: slot * 0.86, borderColor: t.gold, backgroundColor: t.activeBg }]}>
              <Text style={[styles.surahEn, { color: t.goldText }]}>{info.name}</Text>
              <Text style={{ fontFamily: BOOK_FONT, fontSize: base * 0.95, color: t.text }}>{info.ar}</Text>
              <Text style={[styles.surahEn, { color: t.goldText }]}>{info.ayahs} ayahs</Text>
            </View>
          );
        }
        if (l[0] === 'b')
          return (
            <View key={n} style={[styles.line, { height: slot, justifyContent: 'center' }]}>
              <Text style={{ fontFamily: BOOK_FONT, fontSize: base, color: t.text }}>{bismillah(b)}</Text>
            </View>
          );
        const [first, last, centred, lw] = l as [number, number, number, number];
        const fs = Math.min(base, (innerW * 0.95) / lw);
        const ids = [];
        for (let id = first; id <= last; id++) ids.push(id);
        return (
          <View
            key={n}
            style={[styles.line, { height: slot, justifyContent: centred ? 'center' : 'space-between', gap: centred ? fs * 0.35 : 0 }]}
          >
            {ids.map((id) => {
              const k = b.wordAyah[id];
              const on = k === playing;
              return (
                <Text
                  key={id}
                  onPress={() => onWord(k)}
                  suppressHighlighting
                  style={{
                    fontFamily: BOOK_FONT,
                    fontSize: fs,
                    color: t.text,
                    backgroundColor: on ? t.activeBg : 'transparent',
                    borderRadius: 4,
                  }}
                >
                  {b.words[id - 1]}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
});

export function MushafScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [b, setB] = useState<Book | null>(bookLoaded());
  const [failed, setFailed] = useState(false);
  const listRef = useRef<FlatList<number>>(null);

  useEffect(() => {
    if (b) return;
    let alive = true;
    loadBook()
      .then((x) => alive && setB(x))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [b, failed]);

  // where to open: the ayah asked for, otherwise the page read last
  const startPage = useMemo(() => {
    if (!b) return 0;
    const tg = app.bookTarget;
    if (tg) return b.ayahPage[ayahIndex(tg.surah, tg.ayah)] ?? 0;
    return Math.min(Math.max(app.reading.bookPage ?? 0, 0), BOOK_PAGES - 1);
  }, [b]); // eslint-disable-line react-hooks/exhaustive-deps
  const [page, setPage] = useState(startPage);
  useEffect(() => setPage(startPage), [startPage]);

  const playing = useMemo(() => {
    if (!app.ayahPlaying) return -1;
    const [s, a] = app.ayahPlaying.split(':').map(Number);
    return s && a ? ayahIndex(s, a) : -1;
  }, [app.ayahPlaying]);

  // follow the recitation: turn to the page of the ayah being recited
  useEffect(() => {
    if (!b || playing < 0) return;
    const p = b.ayahPage[playing];
    if (p !== page && b.pageFirstAyah[p] !== undefined) {
      listRef.current?.scrollToIndex({ index: p, animated: true });
      setPage(p);
    }
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const headH = 52;
  const footH = 30;
  const pageH = height - insets.top - insets.bottom - headH - footH - 8;

  // keep the latest app for the tap handler
  const appRef = useRef(app);
  appRef.current = app;
  const tap = useRef((k: number) => {
    const { surah, ayah } = ayahOf(k);
    appRef.current.openAyah(surah, ayah);
  }).current;

  const firstAyah = b ? ayahOf(b.pageFirstAyah[page]) : null;
  const info = firstAyah ? surahInfo(firstAyah.surah) : null;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={[styles.head, { height: headH, borderBottomColor: t.line }]}>
        <Pressable onPress={() => app.navigate('readhome')} accessibilityLabel="Back" style={[styles.round, { borderColor: t.line, backgroundColor: t.surface }]}>
          <Ionicons name="chevron-back" size={22} color={t.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
            {info ? info.name : 'Quran'}
          </Text>
          <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
            {b ? `Para ${juzOf(b.pageFirstAyah[page])} · 15 lines · swipe to turn` : '15-line Indo-Pak pages'}
          </Text>
        </View>
        {firstAyah && (
          <Pressable
            onPress={() => app.openReader(firstAyah.surah, firstAyah.ayah)}
            accessibilityLabel="Open this page with translation"
            style={[styles.round, { borderColor: t.line, backgroundColor: t.surface }]}
          >
            <Ionicons name="list-outline" size={20} color={t.green} />
          </Pressable>
        )}
      </View>
      {!b ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          {failed ? (
            <Pressable onPress={() => setFailed(false)} style={[styles.retry, { borderColor: t.line }]}>
              <Text style={{ color: t.text, fontFamily: FONTS.semibold }}>Could not open the pages. Tap to try again</Text>
            </Pressable>
          ) : (
            <ActivityIndicator size="large" color={t.green} />
          )}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={PAGES}
          horizontal
          inverted
          pagingEnabled
          keyExtractor={(p) => String(p)}
          initialScrollIndex={startPage}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const p = Math.round(e.nativeEvent.contentOffset.x / width);
            if (p !== page && p >= 0 && p < BOOK_PAGES) {
              setPage(p);
              app.setReading({ bookPage: p });
            }
          }}
          renderItem={({ item: p }) => (
            <View style={{ width, paddingTop: 4 }}>
              <Page b={b} p={p} t={t} w={width} h={pageH} playing={playing} onWord={tap} />
            </View>
          )}
          extraData={`${playing}|${t.bg}`}
        />
      )}
      <View style={{ height: footH, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[styles.sub, { color: t.goldText }]}>
          {b ? `Page ${page + 1} of ${BOOK_PAGES}` : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  round: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.semibold, fontSize: 16 },
  sub: { fontFamily: FONTS.body, fontSize: 12 },
  line: { flexDirection: 'row-reverse', alignItems: 'center' },
  surahBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 12 },
  surahEn: { fontFamily: FONTS.semibold, fontSize: 11 },
  retry: { padding: 14, borderRadius: 14, borderWidth: 1 },
});
