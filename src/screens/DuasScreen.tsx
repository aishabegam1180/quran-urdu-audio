// Duas from the Quran: full ayahs in the Indo-Pak script (the same text as the reading page) with the
// dua words highlighted, Jalandhari's Urdu translation, categories, search, favourites, share.
// Where the dua starts in each ayah comes from the Uthmani (Tanzil) list: the Indo-Pak ayah is split after
// the same number of words. A script checked that both texts have the same words for every dua ayah and
// that the words on each side of the split match. Until the Indo-Pak text has loaded, the Uthmani text shows.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { arabicNumber, Dua, DuaAyah, DUA_CATEGORIES, DUAS } from '../duas';
import { ayahIndex, loadQuran, QURAN_FONT, QuranText } from '../quran';
import { surahInfo } from '../surahs';
import { FONTS } from '../theme';
import { AppCtx } from '../types';
import { ScreenHeader } from '../ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  ...DUA_CATEGORIES,
  { key: 'prophets', label: 'Prophets' },
  { key: 'favourites', label: 'Favourites' },
];

export function duaRef(d: Dua) {
  const first = d.ayahs[0].a;
  const last = d.ayahs[d.ayahs.length - 1].a;
  return `${surahInfo(d.s).name} ${d.s}:${first}${last !== first ? `–${last}` : ''}`;
}

// a "word" is a group of letters; pause marks standing on their own are not words
const LETTER = /[\u0621-\u064A\u0671-\u06D3\u06D5\u06FA-\u06FC]/;
const wordCount = (s: string) => s.split(/\s+/).filter((w) => LETTER.test(w)).length;

/** The Indo-Pak ayah split into [before the dua, the dua], after as many words as the Uthmani `pre`. */
function splitIndoPak(line: string, a: DuaAyah): [string, string] {
  const n = a.pre ? wordCount(a.pre) : 0;
  if (!n) return ['', line];
  const toks = line.split(' ');
  let seen = 0;
  let i = 0;
  for (; i < toks.length; i++) {
    if (!LETTER.test(toks[i])) continue;
    if (seen === n) break;
    seen++;
  }
  return [toks.slice(0, i).join(' '), toks.slice(i).join(' ')];
}

export function DuasScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [quran, setQuran] = useState<QuranText | null>(null);
  useEffect(() => {
    loadQuran().then(setQuran, () => {}); // on failure the Uthmani text stays
  }, []);
  const parts = (d: Dua, a: DuaAyah): [string, string] =>
    quran ? splitIndoPak(quran.ar[ayahIndex(d.s, a.a)], a) : [a.pre, a.dua];

  const lang = app.duaLang;
  const showUr = lang !== 'en';
  const showEn = lang !== 'ur';

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return DUAS.filter((d) => {
      if (filter === 'prophets' && !d.prophet) return false;
      if (filter === 'favourites' && !app.duaFavs.includes(d.id)) return false;
      if (!['all', 'prophets', 'favourites'].includes(filter) && !d.cats.includes(filter)) return false;
      if (!k) return true;
      const hay = [d.title, d.who, duaRef(d), ...d.cats, ...d.ayahs.map((a) => `${a.ur} ${a.en}`)].join(' ').toLowerCase();
      return hay.includes(k);
    });
  }, [filter, q, app.duaFavs]);

  const share = (d: Dua) => {
    app.openShare({
      kind: 'Dua from the Quran',
      title: `${d.who}: ${d.title}`,
      // the full ayah(s), so the dua is shared with its context
      ar: d.ayahs.map((a) => `${parts(d, a).filter(Boolean).join(' ')} ﴿${arabicNumber(a.a)}﴾`).join(' '),
      quranFont: !!quran,
      ur: showUr ? d.ayahs.map((a) => a.ur).join(' ') : undefined,
      en: showEn ? d.ayahs.map((a) => a.en).join(' ') : undefined,
      ref: duaRef(d),
    });
  };

  // recite just this dua's ayahs, here on the Duas screen (tap again to stop)
  const duaId = (d: Dua) => `dua:${d.id}`;
  const listening = (d: Dua) => app.ayahRange === duaId(d) && !!app.ayahPlaying;
  const listen = (d: Dua) => {
    if (listening(d)) return app.stopAyah();
    const nums = d.ayahs.map((a) => a.a);
    app.playAyahs(d.s, Math.min(...nums), Math.max(...nums), duaId(d));
  };

  const card = ({ item: d }: { item: Dua }) => {
    const fav = app.duaFavs.includes(d.id);
    return (
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <View style={styles.cardTop}>
          <Text style={[styles.title, { color: t.text }]}>{d.title}</Text>
          <Text style={[styles.ref, { color: t.goldText, backgroundColor: t.segment }]}>{duaRef(d)}</Text>
        </View>
        <Text style={[styles.ar, quran && styles.arIndoPak, { color: t.muted }]}>
          {d.ayahs.map((a) => {
            const [pre, dua] = parts(d, a);
            return (
              <Text key={a.a}>
                {pre ? `${pre} ` : ''}
                <Text style={{ color: t.dark ? t.gold : t.green }}>{dua}</Text>
                <Text style={{ color: t.goldText }}>{` ﴿${arabicNumber(a.a)}﴾ `}</Text>
              </Text>
            );
          })}
        </Text>
        {showUr && (
          <View style={[styles.trBlock, { borderTopColor: t.line }]}>
            <Text style={[styles.ur, { color: t.text }]}>{d.ayahs.map((a) => a.ur).join(' ')}</Text>
          </View>
        )}
        {showEn && (
          <View style={[styles.trBlock, { borderTopColor: t.line }]}>
            <Text style={[styles.en, { color: t.text }]}>{d.ayahs.map((a) => a.en).join(' ')}</Text>
          </View>
        )}
        <View style={[styles.actions, { borderTopColor: t.line }]}>
          <Pressable
            onPress={() => listen(d)}
            accessibilityLabel={listening(d) ? 'Stop' : 'Listen to this dua'}
            style={[styles.listen, { backgroundColor: listening(d) ? t.header : t.activeBg }]}
          >
            <Ionicons name={listening(d) ? 'stop' : 'play'} size={13} color={listening(d) ? t.gold : t.green} />
            <Text style={[styles.listenText, { color: listening(d) ? t.headerText : t.green }]}>{listening(d) ? 'Stop' : 'Listen'}</Text>
          </Pressable>
          <Pressable
            onPress={() => app.toggleDuaFav(d.id)}
            accessibilityLabel={fav ? 'Remove from favourites' : 'Add to favourites'}
            style={[styles.round, { borderColor: t.line }]}
          >
            <Ionicons name={fav ? 'heart' : 'heart-outline'} size={17} color={t.goldText} />
          </Pressable>
          <Pressable onPress={() => share(d)} accessibilityLabel="Share this dua" style={[styles.round, { borderColor: t.line }]}>
            <Ionicons name="share-social-outline" size={17} color={t.muted} />
          </Pressable>
          <Text style={[styles.who, { color: t.muted }]} numberOfLines={1}>
            {d.who}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10 }}>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <ScreenHeader t={t} title="Duas from the Quran" subtitle="أدعية من القرآن الكريم" onBack={() => app.navigate('list')} />
        <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Ionicons name="search" size={18} color={t.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search: forgiveness, parents, Musa…"
            placeholderTextColor={t.muted}
            accessibilityLabel="Search duas"
            style={[styles.input, { color: t.text }]}
          />
        </View>
      </View>
      <View style={[styles.langRow, { paddingHorizontal: 20 }]}>
        <Text style={[styles.langLabel, { color: t.muted }]}>Translation</Text>
        <View style={[styles.segment, { backgroundColor: t.segment }]}>
          {([
            ['ur', 'Urdu'],
            ['en', 'English'],
            ['both', 'Both'],
          ] as const).map(([key, label]) => {
            const on = lang === key;
            return (
              <Pressable
                key={key}
                onPress={() => app.setDuaLang(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.seg, on && { backgroundColor: t.surface, elevation: 2 }]}
              >
                <Text style={[styles.segText, { color: on ? t.green : t.muted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((f) => {
            const on = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.chip, { borderColor: on ? t.pillActive : t.line, backgroundColor: on ? t.pillActive : t.pill }]}
              >
                <Text style={[styles.chipText, { color: on ? t.pillActiveText : t.text }]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={list}
        keyExtractor={(d) => d.id}
        renderItem={card}
        extraData={[app.duaFavs, t, lang, app.ayahRange, app.ayahPlaying, quran]}
        initialNumToRender={4}
        windowSize={5}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + insets.bottom, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<Text style={[styles.count, { color: t.muted }]}>{list.length} duas</Text>}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: t.muted }]}>
            {filter === 'favourites' ? 'Tap the heart on a dua to keep it here.' : 'No dua matches your search.'}
          </Text>
        }
        ListFooterComponent={
          <Text style={[styles.credit, { color: t.muted }]}>
            Arabic text: Indo-Pak script, the same as the reading page (QuranWBW.com and Quran.com) · Which ayahs are
            duas and where each starts: QuranWBW.com, matched with the Tanzil Project text (
            <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://tanzil.net').catch(() => {})}>
              tanzil.net
            </Text>
            ) · Urdu translation: Fateh Muhammad Jalandhari · English translation: Saheeh International
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, fontFamily: FONTS.body, fontSize: 14, paddingVertical: 0 },
  chips: { paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13 },
  count: { fontFamily: FONTS.body, fontSize: 12, marginBottom: 2, marginLeft: 4 },
  card: { padding: 16, borderRadius: 18, borderWidth: 1, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 14, lineHeight: 20 },
  ref: { fontFamily: FONTS.semibold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  ar: { fontFamily: FONTS.arabic, fontSize: 22, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl' },
  arIndoPak: { fontFamily: QURAN_FONT, fontSize: 25, lineHeight: 54 },
  ur: { fontFamily: FONTS.urdu, fontSize: 14, lineHeight: 34, textAlign: 'right', writingDirection: 'rtl' },
  en: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 21 },
  trBlock: { borderTopWidth: StyleSheet.hairlineWidth * 2, paddingTop: 10 },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  langLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  segment: { flex: 1, flexDirection: 'row', padding: 3, gap: 3, borderRadius: 12 },
  seg: { flex: 1, minHeight: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: FONTS.semibold, fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingTop: 10 },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  listenText: { fontFamily: FONTS.semibold, fontSize: 13 },
  round: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, textAlign: 'right', fontFamily: FONTS.body, fontSize: 11 },
  empty: { fontFamily: FONTS.body, fontSize: 14, textAlign: 'center', padding: 28 },
  credit: { fontFamily: FONTS.body, fontSize: 11, lineHeight: 16, marginTop: 6, marginHorizontal: 4 },
});
