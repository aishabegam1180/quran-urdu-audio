// Asma ul Husna: the 99 Names of Allah, one at a time, to memorise like a tasbeeh.
// Back / Next (or swipe), jump to any number, a counter for each name, "hide meaning" to test yourself,
// and a "memorised" tick. Everything is saved on the phone, including where you stopped.
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ASMA } from '../asmaData';
import { done, tick } from '../haptics';
import { FONTS } from '../theme';
import { AppCtx } from '../types';

const KEY = 'asma.v1';
// The 99 names recited by the owner's daughter (with the duas at the start and end), cleaned of background noise.
const RECITATION = require('../../assets/asma/asma-ul-husna.mp3');
// When each name starts in the recitation (seconds, one per name, in order). Empty until marked; then the list
// highlights the name being recited.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TIMINGS: { starts: number[] } = require('../../assets/asma/timings.json');
const HAS_TIMINGS = TIMINGS.starts.length === ASMA.length;
const TARGETS = [11, 33, 99, 100];
const BG = '#0F3D2E';
const GOLD = '#D4AF63';

type Saved = { i: number; counts: Record<number, number>; learned: number[]; hide: boolean; target: number };
const EMPTY: Saved = { i: 0, counts: {}, learned: [], hide: false, target: 11 };

export function AsmaScreen({ app }: { app: AppCtx }) {
  const insets = useSafeAreaInsets();
  const [s, setS] = useState<Saved>(EMPTY);
  const [reveal, setReveal] = useState(false);
  const [grid, setGrid] = useState(false);
  const [list, setList] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setS({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => (loaded.current = true));
  }, []);
  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s]);

  const i = Math.min(Math.max(s.i, 0), ASMA.length - 1);
  const name = ASMA[i];
  const total = s.counts[name.n] ?? 0;
  const count = total % s.target;
  const rounds = Math.floor(total / s.target);
  const learned = s.learned.includes(name.n);
  const showMeaning = !s.hide || reveal;

  const go = (k: number) => {
    setReveal(false);
    setS((v) => ({ ...v, i: (k + ASMA.length) % ASMA.length }));
  };

  // swipe the card: left for the next name, right for the one before
  const live = useRef(i);
  live.current = i;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (g.dx < -50) go(live.current + 1);
          else if (g.dx > 50) go(live.current - 1);
        },
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const countOne = () => {
    const next = total + 1;
    if (next % s.target === 0) {
      done();
      app.markStreakDay();
    } else tick();
    setS((v) => ({ ...v, counts: { ...v.counts, [name.n]: (v.counts[name.n] ?? 0) + 1 } }));
  };

  const reset = () =>
    Alert.alert('Reset count?', `${name.tr} will start again from 0.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => setS((v) => ({ ...v, counts: { ...v.counts, [name.n]: 0 } })) },
    ]);

  const pickTarget = () =>
    Alert.alert('How many times?', 'Counts in one round, for every name', [
      ...TARGETS.map((n) => ({ text: String(n), onPress: () => setS((v) => ({ ...v, target: n })) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  const toggleLearned = () =>
    setS((v) => ({ ...v, learned: learned ? v.learned.filter((n) => n !== name.n) : [...v.learned, name.n] }));

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 14 }]}>
      <View style={styles.top}>
        <Pressable onPress={() => app.navigate('list')} accessibilityLabel="Back" style={styles.circle}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Asma ul Husna</Text>
          <Text style={styles.sub}>{s.learned.length} of 99 memorised</Text>
        </View>
        <Pressable
          onPress={() => {
            setReveal(false);
            setS((v) => ({ ...v, hide: !v.hide }));
          }}
          accessibilityLabel={s.hide ? 'Meanings hidden. Show meanings' : 'Hide meanings to test yourself'}
          style={[styles.circle, s.hide && { backgroundColor: 'rgba(255,255,255,0.18)' }]}
        >
          <Ionicons name={s.hide ? 'eye-off-outline' : 'eye-outline'} size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable onPress={() => setList(true)} accessibilityLabel="All 99 names, with Listen" style={styles.circle}>
          <Ionicons name="list-outline" size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable onPress={() => setGrid(true)} accessibilityLabel="Go to a name by number" style={styles.circle}>
          <Ionicons name="grid-outline" size={19} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={styles.card} {...pan.panHandlers}>
        <Pressable onPress={() => setGrid(true)} style={styles.numPill} accessibilityLabel={`Name ${name.n} of 99. Go to another number`}>
          <Text style={styles.numText}>{name.n} / 99</Text>
          <Ionicons name="chevron-down" size={14} color={GOLD} />
        </Pressable>
        <Text style={styles.ar}>{name.ar}</Text>
        <Text style={styles.tr}>{name.tr}</Text>
        {showMeaning ? (
          <>
            <Text style={styles.ur}>{name.ur}</Text>
            <Text style={styles.en}>{name.en}</Text>
          </>
        ) : (
          <Pressable onPress={() => setReveal(true)} style={styles.revealBtn} accessibilityLabel="Show the meaning">
            <Ionicons name="eye-outline" size={16} color="#FFFFFF" />
            <Text style={styles.revealText}>Tap to see the meaning</Text>
          </Pressable>
        )}
        <Pressable onPress={toggleLearned} style={[styles.learnBtn, learned && { backgroundColor: GOLD, borderColor: GOLD }]} accessibilityState={{ checked: learned }}>
          <Ionicons name={learned ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={learned ? BG : '#FFFFFF'} />
          <Text style={[styles.learnText, learned && { color: BG }]}>{learned ? 'Memorised' : 'Mark as memorised'}</Text>
        </Pressable>
      </View>

      <View style={styles.counterRow}>
        <Pressable onPress={reset} accessibilityLabel="Reset count" style={styles.circle}>
          <Ionicons name="refresh" size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable onPress={countOne} style={styles.countBtn} accessibilityRole="button" accessibilityLabel={`Count. ${count} of ${s.target}`}>
          <Text style={styles.count}>
            {count}
            <Text style={styles.countOf}>/{s.target}</Text>
          </Text>
          <Text style={styles.countHint}>{rounds > 0 ? `${rounds} round${rounds > 1 ? 's' : ''} done · tap` : 'Tap to count'}</Text>
        </Pressable>
        <Pressable onPress={pickTarget} accessibilityLabel={`Target ${s.target}. Change`} style={styles.circle}>
          <Text style={styles.targetText}>{s.target}</Text>
        </Pressable>
      </View>

      <View style={styles.navRow}>
        <Pressable onPress={() => go(i - 1)} style={styles.navBtn} accessibilityLabel="Previous name">
          <Ionicons name="chevron-back" size={20} color={BG} />
          <Text style={styles.navText}>Back</Text>
        </Pressable>
        <Pressable onPress={() => go(i + 1)} style={styles.navBtn} accessibilityLabel="Next name">
          <Text style={styles.navText}>Next</Text>
          <Ionicons name="chevron-forward" size={20} color={BG} />
        </Pressable>
      </View>
      <Text style={styles.hint}>Swipe the card to go next or back</Text>

      <AsmaList
        app={app}
        visible={list}
        onClose={() => setList(false)}
        onOpen={(k) => {
          setList(false);
          go(k);
        }}
        learned={s.learned}
      />

      <Modal visible={grid} transparent animationType="fade" onRequestClose={() => setGrid(false)} statusBarTranslucent>
        <Pressable style={styles.scrim} onPress={() => setGrid(false)} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.sheetTitle}>Go to name</Text>
          <Text style={styles.sheetSub}>Gold = memorised</Text>
          <FlatList
            data={ASMA}
            numColumns={6}
            keyExtractor={(n) => String(n.n)}
            initialScrollIndex={Math.floor(i / 6)}
            getItemLayout={(_d, k) => ({ length: 50, offset: 50 * Math.floor(k / 6), index: k })}
            renderItem={({ item }) => {
              const on = item.n === name.n;
              const ok = s.learned.includes(item.n);
              return (
                <Pressable
                  onPress={() => {
                    setGrid(false);
                    go(item.n - 1);
                  }}
                  accessibilityLabel={`${item.n}, ${item.tr}${ok ? ', memorised' : ''}`}
                  style={[styles.cell, ok && { backgroundColor: GOLD }, on && { borderColor: '#FFFFFF', borderWidth: 2 }]}
                >
                  <Text style={[styles.cellText, ok && { color: BG }]}>{item.n}</Text>
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

/** All 99 names in one list, with Listen: plays the recitation and highlights the name being recited. */
function AsmaList({
  app,
  visible,
  onClose,
  onOpen,
  learned,
}: {
  app: AppCtx;
  visible: boolean;
  onClose: () => void;
  onOpen: (i: number) => void;
  learned: number[];
}) {
  const insets = useSafeAreaInsets();
  const player = useAudioPlayer(RECITATION, { updateInterval: 250 });
  const st = useAudioPlayerStatus(player);
  const listRef = useRef<FlatList<(typeof ASMA)[number]>>(null);
  const t = st.currentTime ?? 0;
  const now = useMemo(() => {
    if (!HAS_TIMINGS || !st.playing && t === 0) return -1;
    let i = -1;
    for (let k = 0; k < TIMINGS.starts.length; k++) if (TIMINGS.starts[k] <= t) i = k;
    return i;
  }, [t, st.playing]);
  useEffect(() => {
    if (now >= 0 && visible) listRef.current?.scrollToIndex({ index: now, animated: true, viewPosition: 0.35 });
  }, [now, visible]);
  useEffect(() => {
    if (st.didJustFinish) {
      player.pause();
      player.seekTo(0);
    }
  }, [st.didJustFinish, player]);
  const listen = useCallback(() => {
    if (st.playing) return player.pause();
    // the recitation or tafseer stops while the names play
    if (app.playing) app.playPause();
    if (app.taf.playing) app.tafToggle();
    player.play();
  }, [st.playing, player, app]);
  const close = () => {
    player.pause();
    onClose();
  };
  const mm = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={[styles.listRoot, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.top}>
          <Pressable onPress={close} accessibilityLabel="Close the list" style={styles.circle}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>The 99 Names</Text>
            <Text style={styles.sub}>Tap a name to memorise it</Text>
          </View>
        </View>
        <Pressable onPress={listen} style={styles.listenBtn} accessibilityRole="button" accessibilityLabel={st.playing ? 'Pause' : 'Listen to the 99 names'}>
          <Ionicons name={st.playing ? 'pause' : 'play'} size={22} color={BG} />
          <Text style={styles.listenText}>{st.playing ? 'Pause' : t > 0 ? 'Continue' : 'Listen'}</Text>
          <Text style={styles.listenTime}>{st.duration ? `${mm(t)} / ${mm(st.duration)}` : ''}</Text>
        </Pressable>
        <FlatList
          ref={listRef}
          data={ASMA}
          keyExtractor={(x) => String(x.n)}
          onScrollToIndexFailed={() => {}}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListFooterComponent={
            <Text style={styles.listNote}>
              {"This well-known list is from Jami' at-Tirmidhi 3507; scholars differ on the list itself. Recited by the family of the app's maker."}
            </Text>
          }
          renderItem={({ item, index }) => {
            const on = index === now;
            const ok = learned.includes(item.n);
            return (
              <Pressable onPress={() => onOpen(index)} style={[styles.listRow, on && styles.listRowOn]} accessibilityLabel={`${item.n}, ${item.tr}, ${item.en}`}>
                <View style={[styles.listNum, ok && { backgroundColor: GOLD }]}>
                  <Text style={[styles.listNumText, ok && { color: BG }]}>{item.n}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.listTr, on && { color: BG }]}>{item.tr}</Text>
                  <Text style={[styles.listEn, on && { color: BG }]} numberOfLines={2}>
                    {item.en}
                  </Text>
                  <Text style={[styles.listUr, on && { color: BG }]}>{item.ur}</Text>
                </View>
                <Text style={[styles.listAr, on && { color: BG }]}>{item.ar}</Text>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  listRoot: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  listenBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 12, minHeight: 50, borderRadius: 25, backgroundColor: GOLD, paddingHorizontal: 20 },
  listenText: { fontFamily: FONTS.bold, fontSize: 16, color: BG },
  listenTime: { flex: 1, textAlign: 'right', fontFamily: FONTS.semibold, fontSize: 13, color: BG },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14, marginBottom: 6, backgroundColor: 'rgba(255,255,255,0.06)' },
  listRowOn: { backgroundColor: GOLD },
  listNum: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(212,175,99,0.7)', alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontFamily: FONTS.semibold, fontSize: 13, color: GOLD },
  listTr: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' },
  listEn: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  listUr: { fontFamily: FONTS.urdu, fontSize: 13, lineHeight: 28, color: 'rgba(255,255,255,0.9)', textAlign: 'right' },
  listAr: { fontFamily: FONTS.arabic, fontSize: 26, lineHeight: 48, color: '#FFFFFF' },
  listNote: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 12, paddingHorizontal: 12 },
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 20 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  circle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 24, color: '#FFFFFF' },
  sub: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  card: { flex: 1, marginTop: 16, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(212,175,99,0.4)', alignItems: 'center', justifyContent: 'center', padding: 20, gap: 6 },
  numPill: { position: 'absolute', top: 14, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(212,175,99,0.6)' },
  numText: { fontFamily: FONTS.semibold, fontSize: 14, color: GOLD },
  ar: { fontFamily: FONTS.arabic, fontSize: 52, lineHeight: 96, color: '#FFFFFF', textAlign: 'center' },
  tr: { fontFamily: FONTS.semibold, fontSize: 20, color: GOLD, textAlign: 'center' },
  ur: { fontFamily: FONTS.urdu, fontSize: 20, lineHeight: 44, color: '#FFFFFF', textAlign: 'center', marginTop: 6 },
  en: { fontFamily: FONTS.body, fontSize: 15, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  revealBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)' },
  revealText: { fontFamily: FONTS.semibold, fontSize: 14, color: '#FFFFFF' },
  learnBtn: { position: 'absolute', bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  learnText: { fontFamily: FONTS.semibold, fontSize: 13, color: '#FFFFFF' },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  countBtn: { width: 150, height: 150, borderRadius: 75, borderWidth: 3, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(212,175,99,0.12)' },
  count: { fontFamily: FONTS.bold, fontSize: 46, lineHeight: 54, color: '#FFFFFF' },
  countOf: { fontFamily: FONTS.semibold, fontSize: 20, color: 'rgba(255,255,255,0.75)' },
  countHint: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  targetText: { fontFamily: FONTS.bold, fontSize: 14, color: '#FFFFFF' },
  navRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  navBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 52, borderRadius: 26, backgroundColor: '#FFFFFF' },
  navText: { fontFamily: FONTS.bold, fontSize: 16, color: BG },
  hint: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 8 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '75%', backgroundColor: BG, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  sheetTitle: { fontFamily: FONTS.display, fontSize: 22, color: '#FFFFFF' },
  sheetSub: { fontFamily: FONTS.body, fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 10 },
  cell: { flex: 1, height: 44, margin: 3, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  cellText: { fontFamily: FONTS.semibold, fontSize: 15, color: '#FFFFFF' },
});
