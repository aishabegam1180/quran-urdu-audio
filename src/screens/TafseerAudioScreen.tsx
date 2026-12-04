// Tafseer audio: Tafseer Ibn Kathir in Urdu, one recording per surah, played online.
// The player sits at the top; the list shows every surah with its length and where you stopped.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, LayoutChangeEvent, Linking, Pressable, StyleSheet, Text as RNText, TextProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatTime } from '../library';
import { surahInfo } from '../surahs';
import { hoursText, loadTafseerFiles, TAFSEER_AUDIO_CREDIT, TAFSEER_AUDIO_LINK, TafseerFile } from '../tafseerAudio';
import { FONTS } from '../theme';
import { AppCtx } from '../types';
import { EqBars, ScreenHeader } from '../ui';

const CAP = 1.3;
const Text = (p: TextProps) => <RNText maxFontSizeMultiplier={CAP} {...p} />;
const SPEEDS = [1, 1.25, 1.5, 2];

const nameOf = (f: TafseerFile) => (f.n ? `${f.n}. ${surahInfo(f.n).name}` : 'Introduction & biography');

export function TafseerAudioScreen({ app }: { app: AppCtx }) {
  const { t, taf } = app;
  const insets = useSafeAreaInsets();
  const [files, setFiles] = useState<TafseerFile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [barW, setBarW] = useState(1);

  const load = () => {
    setFailed(false);
    loadTafseerFiles().then(setFiles, () => setFailed(true));
  };
  useEffect(load, []);

  const byN = useMemo(() => new Map((files ?? []).map((f) => [f.n, f])), [files]);
  // the player shows what is loaded, else the surah you came for, else the last one you listened to
  const shown = taf.now ?? byN.get(taf.focus ?? -1) ?? byN.get(taf.pos.last ?? -1) ?? null;
  const isNow = !!shown && taf.now?.n === shown.n;
  const time = isNow ? taf.time : shown ? (taf.pos.pos[shown.n] ?? 0) : 0;
  const total = isNow ? taf.duration : (shown?.secs ?? 0);
  const pct = total ? Math.min(1, time / total) : 0;

  const seekBar = (x: number) => {
    if (!isNow || !total) return;
    app.tafSeek(Math.max(0, Math.min(1, x / barW)) * total);
  };
  const nextSpeed = () => app.setTafSpeed(SPEEDS[(SPEEDS.indexOf(taf.speed) + 1) % SPEEDS.length]);

  const player = shown && (
    <View style={[styles.player, { backgroundColor: t.header }]}>
      <Text style={[styles.eyebrow, { color: t.gold }]}>
        {isNow && taf.playing ? 'NOW PLAYING' : time > 30 ? 'CONTINUE LISTENING' : 'TAFSEER IBN KATHIR · URDU'}
      </Text>
      <View style={styles.playerTop}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.playerTitle, { color: t.headerText }]} numberOfLines={1}>
            {nameOf(shown)}
          </Text>
          {shown.n > 0 && <Text style={[styles.playerAr, { color: t.gold }]}>{surahInfo(shown.n).ar}</Text>}
        </View>
        <Pressable onPress={nextSpeed} accessibilityLabel="Change speed" style={[styles.speed, { borderColor: t.gold }]}>
          <Text style={[styles.speedText, { color: t.gold }]}>{taf.speed}×</Text>
        </Pressable>
      </View>
      <Pressable
        onLayout={(e: LayoutChangeEvent) => setBarW(e.nativeEvent.layout.width || 1)}
        onPress={(e) => seekBar(e.nativeEvent.locationX)}
        accessibilityLabel="Position"
        style={styles.barHit}
      >
        <View style={[styles.bar, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: t.gold, borderRadius: 3 }} />
        </View>
      </Pressable>
      <View style={styles.times}>
        <Text style={[styles.time, { color: t.headerText }]}>{formatTime(time)}</Text>
        <Text style={[styles.time, { color: t.headerText }]}>{taf.waiting && isNow ? 'Loading…' : formatTime(total)}</Text>
      </View>
      <View style={styles.controls}>
        <Skip label="5 min" icon="play-back" onPress={() => app.tafSkip(-300)} on={isNow} color={t.headerText} />
        <Skip label="10 s" icon="play-back" onPress={() => app.tafSkip(-10)} on={isNow} color={t.headerText} />
        <Pressable
          onPress={() => (isNow ? app.tafToggle() : app.playTafseer(shown))}
          accessibilityLabel={isNow && taf.playing ? 'Pause' : 'Play'}
          style={[styles.play, { backgroundColor: t.gold }]}
        >
          {isNow && taf.waiting ? (
            <ActivityIndicator color={t.onGold} />
          ) : (
            <Ionicons name={isNow && taf.playing ? 'pause' : 'play'} size={30} color={t.onGold} style={isNow && taf.playing ? null : { marginLeft: 3 }} />
          )}
        </Pressable>
        <Skip label="10 s" icon="play-forward" onPress={() => app.tafSkip(10)} on={isNow} color={t.headerText} />
        <Skip label="5 min" icon="play-forward" onPress={() => app.tafSkip(300)} on={isNow} color={t.headerText} />
      </View>
    </View>
  );

  const row = ({ item: f }: { item: TafseerFile }) => {
    const playingThis = taf.now?.n === f.n && taf.playing;
    const at = taf.now?.n === f.n ? taf.time : (taf.pos.pos[f.n] ?? 0);
    const done = f.secs ? Math.min(1, at / f.secs) : 0;
    const focus = taf.focus === f.n;
    return (
      <Pressable
        onPress={() => app.playTafseer(f)}
        accessibilityLabel={`Tafseer of ${nameOf(f)}`}
        style={[
          styles.row,
          { backgroundColor: playingThis || focus ? t.activeBg : t.surface, borderColor: focus ? t.gold : t.line },
        ]}
      >
        <View style={[styles.num, { backgroundColor: t.segment }]}>
          {playingThis ? <EqBars color={t.green} playing /> : <Text style={[styles.numText, { color: t.goldText }]}>{f.n || 'i'}</Text>}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
            {f.n ? surahInfo(f.n).name : 'Introduction & biography'}
          </Text>
          <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
            {hoursText(f.secs)}
            {at > 30 ? ` · continue from ${formatTime(at)}` : ''}
          </Text>
          {at > 30 && (
            <View style={[styles.rowBar, { backgroundColor: t.line }]}>
              <View style={{ width: `${done * 100}%`, height: 3, backgroundColor: t.gold, borderRadius: 2 }} />
            </View>
          )}
        </View>
        {f.n > 0 && <Text style={[styles.ar, { color: t.goldText }]}>{surahInfo(f.n).ar}</Text>}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <ScreenHeader t={t} title="Tafseer audio" subtitle="Tafseer Ibn Kathir · Urdu" onBack={app.closeTafseerAudio} />
      </View>
      {!files ? (
        <View style={styles.center}>
          {failed ? (
            <>
              <Ionicons name="cloud-offline-outline" size={36} color={t.muted} />
              <Text style={[styles.sub, { color: t.muted, textAlign: 'center' }]}>
                Could not load the tafseer list. Please check your internet connection.
              </Text>
              <Pressable onPress={load} style={[styles.retry, { backgroundColor: t.header }]}>
                <Text style={[styles.retryText, { color: t.headerText }]}>Try again</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={t.gold} />
          )}
        </View>
      ) : (
        <FlatList
          data={files}
          keyExtractor={(f) => String(f.n)}
          renderItem={row}
          extraData={[taf, t]}
          initialNumToRender={12}
          windowSize={7}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + insets.bottom, gap: 8 }}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 6, marginTop: 8 }}>
              {player}
              <Text style={[styles.note, { color: t.muted }]}>
                The tafseer of each surah is one recording; long surahs run for many hours. The app remembers where you
                stopped. It plays online and uses about 30 MB per hour, so Wi-Fi is best.
              </Text>
            </View>
          }
          ListFooterComponent={
            <Text style={[styles.credit, { color: t.muted }]}>
              {TAFSEER_AUDIO_CREDIT}{' '}
              <RNText style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(TAFSEER_AUDIO_LINK).catch(() => {})}>
                archive.org
              </RNText>
            </Text>
          }
        />
      )}
    </View>
  );
}

function Skip({
  label,
  icon,
  onPress,
  on,
  color,
}: {
  label: string;
  icon: 'play-back' | 'play-forward';
  onPress: () => void;
  on: boolean;
  color: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!on}
      accessibilityLabel={`${icon === 'play-back' ? 'Back' : 'Forward'} ${label}`}
      hitSlop={6}
      style={[styles.skip, !on && { opacity: 0.4 }]}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.skipText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 },
  player: { borderRadius: 22, padding: 18, gap: 8 },
  eyebrow: { fontFamily: FONTS.semibold, fontSize: 11, letterSpacing: 1 },
  playerTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playerTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  playerAr: { fontFamily: FONTS.arabic, fontSize: 18, lineHeight: 30, textAlign: 'left' },
  speed: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  speedText: { fontFamily: FONTS.semibold, fontSize: 13 },
  barHit: { paddingVertical: 10 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  time: { fontFamily: FONTS.body, fontSize: 12, opacity: 0.85 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  play: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  skip: { alignItems: 'center', minWidth: 52, gap: 1 },
  skipText: { fontFamily: FONTS.body, fontSize: 11 },
  note: { fontFamily: FONTS.body, fontSize: 12, lineHeight: 18, marginHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1 },
  num: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.semibold, fontSize: 13 },
  name: { fontFamily: FONTS.semibold, fontSize: 15 },
  sub: { fontFamily: FONTS.body, fontSize: 12 },
  rowBar: { height: 3, borderRadius: 2, marginTop: 4, overflow: 'hidden' },
  ar: { fontFamily: FONTS.arabic, fontSize: 18, lineHeight: 30 },
  retry: { borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10 },
  retryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  credit: { fontFamily: FONTS.body, fontSize: 11, lineHeight: 16, marginTop: 10, marginHorizontal: 4 },
});
