// Morning and evening azkar (from Hisn al-Muslim), each with its own counter: tap the card to count,
// with the same soft click and vibration as the Tasbeeh. A finished zikr is ticked and the list moves on.
// Finishing the morning or the evening azkar counts today's streak. Counts are kept on the phone for the day.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import * as Font from 'expo-font';
import { done as buzzDone, tick } from '../haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AZKAR, Zikr } from '../azkarData';
import { QURAN_FONT } from '../quran';
import { dayKey } from '../streak';
import { FONTS } from '../theme';
import { AppCtx } from '../types';
import { ScreenHeader } from '../ui';

type Part = 'morning' | 'evening';
type Saved = { day: string; morning: Record<number, number>; evening: Record<number, number> };
const KEY = 'azkar.v1';
const CAP = 1.3;

export function AzkarScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();
  const today = dayKey(app.today);
  const [part, setPart] = useState<Part>(() => (app.today.getHours() < 15 ? 'morning' : 'evening'));
  const [saved, setSaved] = useState<Saved>({ day: today, morning: {}, evening: {} });
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [fontReady, setFontReady] = useState(false);
  const listRef = useRef<FlatList<Zikr>>(null);
  const click = useAudioPlayer(require('../../assets/sounds/bead.wav'));

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        const s = v ? (JSON.parse(v) as Saved) : null;
        if (s && s.day === today) setSaved(s); // a new day starts fresh
      })
      .catch(() => {});
    Font.loadAsync({ [QURAN_FONT]: require('../../assets/fonts/AlQuranIndoPak.ttf') })
      .then(() => setFontReady(true)) // every zikr in the same Indo-Pak lettering as the Quran
      .catch(() => {}); // if the font fails, the plain Arabic style stays
  }, [today]);

  const list = useMemo(() => AZKAR.filter((z) => z.time === 'both' || z.time === part), [part]);
  const counts = saved[part];
  const done = list.filter((z) => (counts[z.id] ?? 0) >= z.count).length;
  const finished = done === list.length;

  const store = (next: Saved) => {
    setSaved(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  const tap = (z: Zikr, index: number) => {
    const n = counts[z.id] ?? 0;
    if (n >= z.count) return;
    const nn = n + 1;
    const next = { ...saved, day: today, [part]: { ...counts, [z.id]: nn } };
    store(next);
    const complete = nn >= z.count;
    if (complete) buzzDone();
    else tick();
    if (!app.playing) {
      try {
        click.seekTo(0)?.catch?.(() => {});
        click.play();
      } catch {
        // no sound is fine
      }
    }
    if (complete) {
      const allDone = list.every((x) => ((x.id === z.id ? nn : next[part][x.id]) ?? 0) >= x.count);
      if (allDone) app.markStreakDay();
      else {
        // move on to the next one still to do
        const k = list.findIndex((x, i) => i > index && (next[part][x.id] ?? 0) < x.count);
        if (k >= 0)
          setTimeout(() => {
            try {
              if (k < list.length) listRef.current?.scrollToIndex({ index: k, animated: true, viewPosition: 0.1 });
            } catch {
              // the list changed (e.g. Morning/Evening switched): no scroll
            }
          }, 350);
      }
    }
  };

  const reset = () => store({ ...saved, day: today, [part]: {} });

  const toggleInfo = (id: number) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const renderItem = ({ item: z, index }: { item: Zikr; index: number }) => {
    const n = counts[z.id] ?? 0;
    const complete = n >= z.count;
    const info = open.has(z.id);
    return (
      <Pressable
        onPress={() => tap(z, index)}
        accessibilityLabel={`${z.quran ? z.quran.label + '. ' : ''}${complete ? 'Done' : `Count ${n} of ${z.count}`}. Tap to count`}
        style={[
          styles.card,
          { backgroundColor: complete ? t.activeBg : t.surface, borderColor: complete ? t.green : t.line, opacity: complete ? 0.85 : 1 },
        ]}
      >
        <View style={styles.cardTop}>
          {z.quran ? (
            <Text maxFontSizeMultiplier={CAP} style={[styles.tag, { color: t.goldText, borderColor: t.line }]} numberOfLines={1}>
              {z.quran.label}
            </Text>
          ) : (
            <Text maxFontSizeMultiplier={CAP} style={[styles.times, { color: t.muted }]}>
              {z.count === 1 ? 'Once' : `${z.count} times`}
            </Text>
          )}
          <View style={{ flex: 1 }} />
          <View style={[styles.count, { backgroundColor: complete ? t.green : t.header }]}>
            {complete ? (
              <Ionicons name="checkmark" size={16} color="#FFFFFF" />
            ) : (
              <Text maxFontSizeMultiplier={CAP} style={[styles.countText, { color: t.headerText }]}>
                {n}/{z.count}
              </Text>
            )}
          </View>
        </View>
        {z.ar.map((a, i) => (
          <Text key={i} style={[fontReady ? styles.quran : styles.arabic, { color: t.text }]}>
            {a}
          </Text>
        ))}
        {!!z.ur && (
          <View style={[styles.block, { borderTopColor: t.line }]}>
            <Text style={[styles.urdu, { color: t.text }]}>{z.ur.join(' ')}</Text>
          </View>
        )}
        <View style={[styles.block, { borderTopColor: t.line }]}>
          <Text style={[styles.english, { color: t.text }]}>{z.en.join(' ')}</Text>
        </View>
        <Pressable onPress={() => toggleInfo(z.id)} hitSlop={6} style={styles.infoBtn} accessibilityLabel={info ? 'Hide virtue and reference' : 'Show virtue and reference'}>
          <Ionicons name={info ? 'chevron-up' : 'information-circle-outline'} size={16} color={t.goldText} />
          <Text maxFontSizeMultiplier={CAP} style={[styles.infoText, { color: t.goldText }]}>
            {info ? 'Hide' : 'Virtue & reference'}
          </Text>
        </Pressable>
        {info && (
          <View style={{ gap: 6 }}>
            {!!z.virtue && <Text maxFontSizeMultiplier={CAP} style={[styles.small, { color: t.text }]}>{z.virtue}</Text>}
            <Text maxFontSizeMultiplier={CAP} style={[styles.small, { color: t.muted }]}>
              Reference: {z.ref}
            </Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 10 }]}>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <ScreenHeader t={t} title={part === 'morning' ? 'Morning azkar' : 'Evening azkar'} onBack={() => app.navigate('list')} />
        <View style={[styles.seg, { backgroundColor: t.segment }]}>
          {(['morning', 'evening'] as Part[]).map((p) => {
            const on = p === part;
            return (
              <Pressable key={p} onPress={() => setPart(p)} style={[styles.segBtn, on && { backgroundColor: t.header }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <Ionicons name={p === 'morning' ? 'sunny-outline' : 'moon-outline'} size={15} color={on ? t.gold : t.text} />
                <Text maxFontSizeMultiplier={CAP} style={[styles.segText, { color: on ? t.headerText : t.text }]}>
                  {p === 'morning' ? 'Morning' : 'Evening'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.progressRow}>
          <Text maxFontSizeMultiplier={CAP} style={[styles.small, { color: t.text, flex: 1 }]}>
            {finished ? 'All done — may Allah accept it from you' : `${done} of ${list.length} done · tap a card to count`}
          </Text>
          <Pressable onPress={reset} hitSlop={8} accessibilityLabel="Start again">
            <Ionicons name="refresh" size={18} color={t.muted} />
          </Pressable>
        </View>
        <View style={[styles.bar, { backgroundColor: t.track }]}>
          <View style={{ width: `${(done / list.length) * 100}%`, height: 6, backgroundColor: t.green }} />
        </View>
      </View>
      <FlatList
        ref={listRef}
        data={list}
        keyExtractor={(z) => String(z.id)}
        renderItem={renderItem}
        extraData={[counts, open, fontReady, t]}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 30, width: '100%', maxWidth: 720, alignSelf: 'center' }}
        onScrollToIndexFailed={() => {}}
        ListFooterComponent={
          <Text maxFontSizeMultiplier={CAP} style={[styles.credit, { color: t.muted }]}>
            Azkar from Hisn al-Muslim by Sa'id al-Qahtani, via the open "Morning and Evening Adhkar DB", © 2024 Seen Arabic (MIT licence).
            Quranic azkar use the app's Quran text with Urdu by Jalandhari and English by Saheeh International.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 22, gap: 4 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segText: { fontFamily: FONTS.semibold, fontSize: 14 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  card: { borderWidth: 1.5, borderRadius: 18, padding: 14, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { fontFamily: FONTS.semibold, fontSize: 12, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, flexShrink: 1 },
  times: { fontFamily: FONTS.medium, fontSize: 12 },
  count: { minWidth: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  countText: { fontFamily: FONTS.bold, fontSize: 13 },
  arabic: { fontFamily: FONTS.arabic, fontSize: 23, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl' },
  quran: { fontFamily: QURAN_FONT, fontSize: 24, lineHeight: 48, textAlign: 'right', writingDirection: 'rtl' },
  block: { borderTopWidth: StyleSheet.hairlineWidth * 2, paddingTop: 10 },
  urdu: { fontFamily: FONTS.urdu, fontSize: 15, lineHeight: 34, textAlign: 'right', writingDirection: 'rtl' },
  english: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 21 },
  infoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  infoText: { fontFamily: FONTS.semibold, fontSize: 12 },
  small: { fontFamily: FONTS.body, fontSize: 12.5, lineHeight: 19 },
  credit: { fontFamily: FONTS.body, fontSize: 11, lineHeight: 16, marginTop: 6, textAlign: 'center' },
});
