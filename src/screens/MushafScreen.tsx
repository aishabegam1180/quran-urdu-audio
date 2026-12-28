// Quran book view: the 13-line Indo-Pak pages (Taj Company print, 847 pages), swiped right-to-left like the printed
// Quran, in the printed style: a flower border round every page (wider on the two opening pages, which also get a
// flower panel), every line in its own ruled box, surah titles in a cartouche with the ayah and ruku counts beside
// them, bismillah in a cartouche, and the ruku marks in the margin (number in the surah, ayahs in the ruku, number
// in the para). The Quran words are shown exactly as in the QUL text, made a little bolder like print.
// Tap a word to open that ayah's options (tafseer, bookmark, note, play). The ayah being recited is highlighted.
import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ayahOf, Book, BOOK_FONT, BOOK_PAGES, bookLoaded, loadBook, RukuMark, surahKind } from '../mushaf';
import { ayahIndex } from '../quran';
import { JUZ, SURAHS, surahInfo } from '../surahs';
import { FONTS } from '../theme';
import { AppCtx } from '../types';

const PAGES = Array.from({ length: BOOK_PAGES }, (_, i) => i);
const FLOWERS = require('../../assets/mushaf/flowers.png');
const CART_TITLE = require('../../assets/mushaf/cartouche-title.png');
const CART_SIDE = require('../../assets/mushaf/cartouche-side.png');
const CART_BISM = require('../../assets/mushaf/cartouche-bismillah.png');

// paper and ink stay the same in dark mode, like a printed page
const INK = '#1A1A1A';
const GOLD = '#C9962B';
const PAPER = '#FFFDF7';
const MARKER = '#1D5B3A';
const PLAYING = 'rgba(201,150,43,0.28)';
const MARGIN = 28; // the margin column for the ruku marks
const HEAD = 26; // the line above the frame: surah, page, para

const DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const urduNum = (n: number) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)]);

// the first four words of Al-Fatiha are the bismillah, copied from the same text
const bismillah = (b: Book) => b.words.slice(0, 4).join(' ');

// Bold like print: the font has no bold version, so each piece is drawn again three times, a hair to the side,
// down, and both. That thickens every stroke and stays sharp (a shadow would blur).
const boldOffsets = (fs: number): [number, number][] => {
  const d = Math.max(0.8, fs * 0.05);
  return [
    [d, 0],
    [0, d * 0.7],
    [d, d * 0.7],
  ];
};

// a word that begins with a mark (waqf, ruku or ayah-end signs) rather than a letter
const startsWithMark = (w: string) => /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/.test(w);

// A waqf sign written after a word (e.g. "رَبِّهِمْ ۗ") is drawn by the font out over the space that follows,
// and Android cuts off whatever falls outside a piece of text. Two no-break spaces after it give the sign its
// room, as in print, so it is drawn.
const endsWithSpacedMark = (w: string) => w.replace(/ ([\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]+)(?= |$)/g, ' $1\u00A0\u00A0');

// an ayah-end sign (circle with the number, and any ruku or sajda sign) rather than a word
const isMarker = (w: string) => /[\uF500-\uF8FF]/.test(w) && !/[\u0621-\u064A\u0671-\u06D3]/.test(w);

function juzOfAyah(k: number) {
  let j = 1;
  for (const z of JUZ) if (ayahIndex(z.surah, z.ayah) <= k) j = z.n;
  return j;
}

function RukuSign({ m }: { m: RukuMark }) {
  const [inSurah, ayahs, inPara] = m;
  return (
    <Pressable
      onPress={() => Alert.alert('Ruku', `Ruku ${inSurah} of this surah\n${ayahs} ayahs in this ruku\nRuku ${inPara} of this para`)}
      accessibilityLabel={`Ruku ${inSurah} of this surah, ${ayahs} ayahs, ruku ${inPara} of this para`}
      style={styles.ruku}
      hitSlop={6}
    >
      <Text allowFontScaling={false} style={styles.rukuNum}>{urduNum(inSurah)}</Text>
      <View style={styles.rukuMid}>
        <Text allowFontScaling={false} style={styles.rukuAin}>ع</Text>
        <Text allowFontScaling={false} style={styles.rukuNum}>{urduNum(ayahs)}</Text>
      </View>
      <Text allowFontScaling={false} style={styles.rukuNum}>{urduNum(inPara)}</Text>
    </Pressable>
  );
}

const Page = memo(function Page({
  b,
  p,
  w,
  h,
  playing,
  onWord,
}: {
  b: Book;
  p: number;
  w: number;
  h: number;
  playing: number; // ayah being recited (0–6235), or -1
  onWord: (k: number) => void;
}) {
  const lines = b.pages[p];
  const opening = p < 2; // Al-Fatiha and the start of Al-Baqarah, as in print
  const pad = opening ? 16 : 8;
  const frameH = h - HEAD;
  const innerW = w - 8 - 2 * pad - 10 - MARGIN; // page padding, flower border, frame lines, margin
  const innerH = frameH - 2 * pad - 10;
  const slot = innerH / 13;
  const textH = opening ? slot * 1.25 : slot;
  // one size for the page, smaller only for the few very long printed lines
  const base = Math.min(((innerW - 12) * 0.96) / 16.2, slot / 1.8) * (opening ? 1.08 : 1);

  const first = ayahOf(b.pageFirstAyah[p]);
  const head = surahInfo(first.surah);

  const row = (n: number, height: number, body: React.ReactNode, mark?: RukuMark[]) => (
    <View key={n} style={[styles.row, { height }]}>
      <View style={styles.margin}>{mark?.map((m, i) => <RukuSign key={i} m={m} />)}</View>
      <View style={styles.cell}>{body}</View>
    </View>
  );

  return (
    <View style={{ width: w, height: h, paddingHorizontal: 4, backgroundColor: PAPER }}>
      <View style={styles.head}>
        <Text allowFontScaling={false} style={styles.headQ}>{`سُوْرَةُ ${head.ar}`}</Text>
        <Text allowFontScaling={false} style={styles.headNum}>{urduNum(p + 1)}</Text>
        <Text allowFontScaling={false} style={styles.headUr}>{`پارہ ${urduNum(juzOfAyah(b.pageFirstAyah[p]))}`}</Text>
      </View>
      <ImageBackground source={FLOWERS} resizeMode="repeat" style={[styles.flowers, { padding: pad }]}>
        <View style={styles.frameOuter}>
          <View style={[styles.frameInner, { justifyContent: opening || lines.length === 13 ? 'flex-start' : 'center' }]}>
            {opening && <ImageBackground source={FLOWERS} resizeMode="repeat" style={styles.panel} />}
            {lines.map((l, n) => {
              if (l[0] === 's') {
                const s = l[1] as number;
                const info = surahInfo(s);
                const kind = surahKind(s);
                const height = opening ? slot * 1.3 : slot;
                const rowW = innerW - 12; // the cell's width
                const sideW = rowW * 0.17;
                const titleW = rowW - 2 * sideW - 12 - height * 0.8; // less the cartouche's pointed ends
                const fs = Math.min(height * 0.32, titleW / 13.5);
                const sideFs = Math.min(height * 0.2, sideW / 6);
                return row(
                  n,
                  height,
                  <View style={styles.titleRow}>
                    <View style={styles.side}>
                      <Image source={CART_SIDE} style={styles.fill} resizeMode="stretch" />
                      <Text allowFontScaling={false} style={[styles.sideText, { fontSize: sideFs, lineHeight: sideFs * 1.7 }]}>{`رُكُوْعَاتُهَا\n${urduNum(b.surahRukus[s - 1])}`}</Text>
                    </View>
                    <View style={[styles.title, { paddingHorizontal: height * 0.4 }]}>
                      <Image source={CART_TITLE} style={styles.fill} resizeMode="stretch" />
                      <Text allowFontScaling={false} style={[styles.titleText, { fontSize: fs }]} numberOfLines={1} adjustsFontSizeToFit>
                        {`﴿${urduNum(s)}﴾ سُوْرَةُ ${info.ar} ${kind.makki ? 'مَكِّيَّةٌ' : 'مَدَنِيَّةٌ'} ﴿${urduNum(kind.order)}﴾`}
                      </Text>
                    </View>
                    <View style={styles.side}>
                      <Image source={CART_SIDE} style={styles.fill} resizeMode="stretch" />
                      <Text allowFontScaling={false} style={[styles.sideText, { fontSize: sideFs, lineHeight: sideFs * 1.7 }]}>{`اٰيَاتُهَا\n${urduNum(info.ayahs)}`}</Text>
                    </View>
                  </View>,
                );
              }
              if (l[0] === 'b') {
                const height = opening ? slot * 1.2 : slot;
                return row(
                  n,
                  height,
                  <View style={styles.bism}>
                    <Image source={CART_BISM} style={styles.fill} resizeMode="stretch" />
                    <View>
                      <Text allowFontScaling={false} style={[styles.word, { fontSize: Math.min(base, height * 0.42) }]}>{bismillah(b)}</Text>
                      {boldOffsets(Math.min(base, height * 0.42)).map(([dx, dy], c) => (
                        <Text key={c} allowFontScaling={false} style={[styles.word, styles.boldCopy, { fontSize: Math.min(base, height * 0.42), left: dx, top: dy }]}>
                          {bismillah(b)}
                        </Text>
                      ))}
                    </View>
                  </View>,
                );
              }
              const [firstId, lastId, centred, lw] = l as [number, number, number, number];
              const fs = Math.min(base, ((innerW - 12) * 0.95) / lw);
              const ids = [];
              for (let id = firstId; id <= lastId; id++) ids.push(id);
              // Words are laid out across the line (stretched edge to edge like print). Each piece gets a little room
              // on both sides: the font draws waqf signs reaching back over the space before them, and the phone
              // would cut off anything drawn outside a piece. A sign that comes after a
              // word (an ayah-end circle with its waqf or ruku sign, or a waqf sign) is kept in the same piece
              // as that word, so the font places it exactly as in print; drawn on its own, Android drops it.
              const groups: { k: number; parts: string[] }[] = [];
              for (const id of ids) {
                const word = b.words[id - 1];
                const k = b.wordAyah[id];
                if (startsWithMark(word) && groups.length) groups[groups.length - 1].parts.push(word);
                else groups.push({ k, parts: [startsWithMark(word) ? `\u00A0${word}` : word] });
              }
              return row(
                n,
                textH,
                <View style={[styles.line, { justifyContent: centred ? 'center' : 'space-between', gap: centred ? fs * 0.35 : 0 }]}>
                  {groups.map((g, gi) => {
                    const pad = fs * 0.45;
                    const parts = g.parts.map((w, i) => (
                      <Text key={i} style={isMarker(w) ? { color: MARKER } : undefined}>
                        {endsWithSpacedMark(i ? ` ${w}` : w)}
                      </Text>
                    ));
                    return (
                      <View key={gi} style={{ marginHorizontal: -pad }}>
                        <Text
                          allowFontScaling={false}
                          onPress={() => onWord(g.k)}
                          suppressHighlighting
                          style={[styles.word, { fontSize: fs, paddingHorizontal: pad }, g.k === playing && { backgroundColor: PLAYING }]}
                        >
                          {parts}
                        </Text>
                        {boldOffsets(fs).map(([dx, dy], c) => (
                          <Text
                            key={c}
                            allowFontScaling={false}
                            pointerEvents="none"
                            importantForAccessibility="no"
                            style={[styles.word, styles.boldCopy, { fontSize: fs, paddingHorizontal: pad, left: dx, top: dy }]}
                          >
                            {parts}
                          </Text>
                        ))}
                      </View>
                    );
                  })}
                </View>,
                b.rukuMarks.get(`${p}:${n}`),
              );
            })}
          </View>
        </View>
      </ImageBackground>
    </View>
  );
});

type JumpTab = 'surah' | 'para' | 'page';

function JumpSheet({ visible, onClose, onPage, b }: { visible: boolean; onClose: () => void; onPage: (p: number) => void; b: Book }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<JumpTab>('surah');
  const [num, setNum] = useState('');
  useEffect(() => {
    if (visible) setNum('');
  }, [visible]);
  const go = (p: number) => {
    onClose();
    onPage(Math.min(Math.max(p, 0), BOOK_PAGES - 1));
  };
  const items =
    tab === 'surah'
      ? SURAHS.map((s) => ({ key: `s${s.n}`, n: s.n, en: s.name, ar: s.ar, page: b.ayahPage[ayahIndex(s.n, 1)] }))
      : JUZ.map((z) => ({ key: `j${z.n}`, n: z.n, en: z.name, ar: '', page: b.ayahPage[ayahIndex(z.surah, z.ayah)] }));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.tabs}>
          {(['surah', 'para', 'page'] as JumpTab[]).map((x) => (
            <Pressable key={x} onPress={() => setTab(x)} style={[styles.tab, tab === x && styles.tabOn]} accessibilityState={{ selected: tab === x }}>
              <Text style={[styles.tabText, tab === x && { color: '#FFFFFF' }]}>{x === 'surah' ? 'Surah' : x === 'para' ? 'Para' : 'Page'}</Text>
            </Pressable>
          ))}
        </View>
        {tab === 'page' ? (
          <View style={styles.pageRow}>
            <TextInput
              value={num}
              onChangeText={(v) => setNum(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder={`1 – ${BOOK_PAGES}`}
              style={styles.input}
              maxLength={3}
              autoFocus
              onSubmitEditing={() => num && go(Number(num) - 1)}
            />
            <Pressable onPress={() => num && go(Number(num) - 1)} style={styles.goBtn} accessibilityLabel="Go to page">
              <Text style={styles.goText}>Go</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => it.key}
            style={{ maxHeight: 460 }}
            renderItem={({ item }) => (
              <Pressable onPress={() => go(item.page)} style={styles.item}>
                <Text style={styles.itemNum}>{item.n}</Text>
                <Text style={styles.itemEn} numberOfLines={1}>
                  {tab === 'para' ? `Para ${item.n} · ${item.en}` : item.en}
                </Text>
                {!!item.ar && <Text style={styles.itemAr}>{item.ar}</Text>}
                <Text style={styles.itemPage}>p. {item.page + 1}</Text>
              </Pressable>
            )}
          />
        )}
      </View>
    </Modal>
  );
}

export function MushafScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [b, setB] = useState<Book | null>(bookLoaded());
  const [failed, setFailed] = useState(false);
  const [jump, setJump] = useState(false);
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

  const turnTo = (p: number) => {
    if (p < 0 || p >= BOOK_PAGES) return;
    listRef.current?.scrollToIndex({ index: p, animated: Math.abs(p - page) === 1 });
    setPage(p);
    app.setReading({ bookPage: p });
  };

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
  const footH = 64;
  const pageH = height - insets.top - insets.bottom - headH - footH - 4;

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
      <View style={[styles.bar, { height: headH, borderBottomColor: t.line }]}>
        <Pressable onPress={() => app.navigate('readhome')} accessibilityLabel="Back" style={[styles.round, { borderColor: t.line, backgroundColor: t.surface }]}>
          <Ionicons name="chevron-back" size={22} color={t.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.barTitle, { color: t.text }]} numberOfLines={1}>
            {info ? info.name : 'Quran'}
          </Text>
          <Text style={[styles.barSub, { color: t.muted }]} numberOfLines={1}>
            {b ? `Para ${juzOfAyah(b.pageFirstAyah[page])} · ${BOOK_PAGES} pages` : '13-line Indo-Pak pages'}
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
        <>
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
              <View style={{ width, paddingTop: 2 }}>
                <Page b={b} p={p} w={width} h={pageH} playing={playing} onWord={tap} />
              </View>
            )}
            extraData={playing}
          />
          <JumpSheet visible={jump} onClose={() => setJump(false)} onPage={turnTo} b={b} />
        </>
      )}
      <View style={[styles.nav, { height: footH, borderTopColor: t.line }]}>
        {/* the next page is to the left, as in a printed Quran */}
        <Pressable
          disabled={!b || page >= BOOK_PAGES - 1}
          onPress={() => turnTo(page + 1)}
          accessibilityLabel="Next page"
          style={[styles.navBtn, { backgroundColor: t.green, opacity: !b || page >= BOOK_PAGES - 1 ? 0.4 : 1 }]}
        >
          <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
          <Text style={styles.navText}>Next</Text>
        </Pressable>
        <Pressable disabled={!b} onPress={() => setJump(true)} accessibilityLabel={`Page ${page + 1} of ${BOOK_PAGES}. Go to a surah, para or page`} style={[styles.pageBtn, { borderColor: t.line, backgroundColor: t.surface }]}>
          <Text style={[styles.pageBtnText, { color: t.text }]}>{`Page ${page + 1}`}</Text>
          <Text style={[styles.barSub, { color: t.muted }]}>Tap to go to</Text>
        </Pressable>
        <Pressable
          disabled={!b || page <= 0}
          onPress={() => turnTo(page - 1)}
          accessibilityLabel="Previous page"
          style={[styles.navBtn, { backgroundColor: t.green, opacity: !b || page <= 0 ? 0.4 : 1 }]}
        >
          <Text style={styles.navText}>Back</Text>
          <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  round: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  barTitle: { fontFamily: FONTS.semibold, fontSize: 16 },
  barSub: { fontFamily: FONTS.body, fontSize: 12 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minHeight: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  navText: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' },
  pageBtn: { flex: 1.1, minHeight: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pageBtnText: { fontFamily: FONTS.bold, fontSize: 15 },
  retry: { padding: 14, borderRadius: 14, borderWidth: 1 },

  head: { height: HEAD, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  headQ: { fontFamily: BOOK_FONT, fontSize: 15, color: INK },
  headNum: { fontFamily: BOOK_FONT, fontSize: 15, color: INK },
  headUr: { fontFamily: FONTS.urdu, fontSize: 11, color: INK, lineHeight: 24 },
  flowers: { flex: 1, borderWidth: 1, borderColor: INK, marginBottom: 2 },
  frameOuter: { flex: 1, borderWidth: 2, borderColor: INK, padding: 2, backgroundColor: GOLD },
  frameInner: { flex: 1, borderWidth: 1.5, borderColor: INK, backgroundColor: PAPER, overflow: 'hidden' },
  panel: { flex: 1, borderBottomWidth: 1.5, borderColor: INK },

  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: INK },
  margin: { width: MARGIN, borderRightWidth: 1, borderColor: INK, alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, justifyContent: 'center', paddingHorizontal: 6 },
  line: { flexDirection: 'row-reverse', alignItems: 'center' },
  word: { fontFamily: BOOK_FONT, color: INK },
  boldCopy: { position: 'absolute', top: 0 },

  ruku: { alignItems: 'center' },
  rukuNum: { fontFamily: BOOK_FONT, fontSize: 9, lineHeight: 11, color: INK, includeFontPadding: false },
  rukuMid: { flexDirection: 'row-reverse', alignItems: 'center', gap: 1 },
  rukuAin: { fontFamily: BOOK_FONT, fontSize: 15, lineHeight: 17, color: MARKER, includeFontPadding: false },

  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  title: { flex: 1, height: '82%', alignItems: 'center', justifyContent: 'center' },
  titleText: { fontFamily: BOOK_FONT, color: INK, textAlign: 'center' },
  side: { width: '17%', height: '86%', alignItems: 'center', justifyContent: 'center' },
  sideText: { fontFamily: BOOK_FONT, color: INK, textAlign: 'center', lineHeight: undefined },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  bism: { flex: 1, marginVertical: 5, marginHorizontal: '6%', alignItems: 'center', justifyContent: 'center' },

  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: '#1F5D45', alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: '#1F5D45' },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14, color: '#1F5D45' },
  pageRow: { flexDirection: 'row', gap: 10, marginVertical: 8 },
  input: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: '#BBBBBB', borderRadius: 12, paddingHorizontal: 14, fontFamily: FONTS.body, fontSize: 18, color: INK },
  goBtn: { minWidth: 80, minHeight: 48, borderRadius: 12, backgroundColor: '#1F5D45', alignItems: 'center', justifyContent: 'center' },
  goText: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#DDDDDD' },
  itemNum: { width: 28, fontFamily: FONTS.semibold, fontSize: 13, color: '#8A6A1F' },
  itemEn: { flex: 1, fontFamily: FONTS.body, fontSize: 15, color: INK },
  itemAr: { fontFamily: BOOK_FONT, fontSize: 18, color: INK },
  itemPage: { width: 56, textAlign: 'right', fontFamily: FONTS.body, fontSize: 12, color: '#777777' },
});
