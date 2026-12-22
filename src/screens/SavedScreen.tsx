// Saved: favourite surahs, listening moments (bookmarks with the exact time) and bookmarked ayahs.
import { Ionicons } from '@expo/vector-icons';
import { Alert, FlatList, FlatListProps, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bookmark, formatTime } from '../library';
import { ayahKey } from '../reading';
import { surahInfo } from '../surahs';
import { FONTS } from '../theme';
import { AppCtx } from '../types';
import { ScreenHeader, StarBadge } from '../ui';
import { shortDate } from './NotesScreen';

type Row =
  | { kind: 'head'; key: string; title: string; hint: string }
  | { kind: 'fav'; key: string; n: number }
  | { kind: 'moment'; key: string; b: Bookmark }
  | { kind: 'ayah'; key: string; surah: number; ayah: number };

/** The list itself, also shown in the Saved tab on the home screen. Three groups, kept apart:
 *  favourite surahs, listening moments (exact time) and bookmarked ayahs (for reading). */
export function SavedList({
  app,
  bottomPad,
  header,
  onScroll,
  onScrollBeginDrag,
}: {
  app: AppCtx;
  bottomPad: number;
  header?: React.ReactElement;
  onScroll?: FlatListProps<unknown>['onScroll'];
  onScrollBeginDrag?: () => void;
}) {
  const { t } = app;
  const moments = [...app.bookmarks].sort((a, b) => b.savedAt - a.savedAt).filter((b) => app.trackById(b.trackId));
  const ayahs = app.reading.marks
    .map((k) => k.split(':').map(Number))
    .filter(([s, a]) => s >= 1 && s <= 114 && a >= 1)
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const rows: Row[] = [];
  if (app.reading.favs.length) {
    rows.push({ kind: 'head', key: 'h-fav', title: 'Favourite surahs', hint: 'Tap to play from the beginning' });
    app.reading.favs.forEach((n) => rows.push({ kind: 'fav', key: `f-${n}`, n }));
  }
  if (moments.length) {
    rows.push({ kind: 'head', key: 'h-mom', title: 'Listening moments', hint: 'Tap to continue from that exact time' });
    moments.forEach((b) => rows.push({ kind: 'moment', key: `m-${b.trackId}`, b }));
  }
  if (ayahs.length) {
    rows.push({ kind: 'head', key: 'h-ayah', title: 'Bookmarked ayahs', hint: 'Tap to open the ayah on the reading page' });
    ayahs.forEach(([s, a]) => rows.push({ kind: 'ayah', key: `a-${s}:${a}`, surah: s, ayah: a }));
  }

  const confirm = (title: string, onYes: () => void) =>
    Alert.alert(title, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: onYes },
    ]);
  const removeMoment = (b: Bookmark) => confirm('Remove bookmark?', () => app.removeBookmark(b.trackId));
  const removeFav = (n: number) => confirm('Remove from favourites?', () => app.toggleFavSurah(n));
  const removeAyah = (s: number, a: number) => confirm('Remove ayah bookmark?', () => app.toggleAyahMark(ayahKey(s, a)));
  const playFav = (n: number) => {
    const i = app.trackForAyah(n, 1);
    if (i >= 0) app.pick(i);
  };
  const close = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label}>
      <Ionicons name="close" size={18} color={t.muted} />
    </Pressable>
  );

  const render = (r: Row) => {
    if (r.kind === 'head')
      return (
        <View style={styles.head}>
          <Text style={[styles.headTitle, { color: t.text }]}>{r.title}</Text>
          <Text style={[styles.sub, { color: t.muted }]}>{r.hint}</Text>
        </View>
      );
    if (r.kind === 'fav') {
      const info = surahInfo(r.n);
      return (
        <Pressable
          onPress={() => playFav(r.n)}
          onLongPress={() => removeFav(r.n)}
          style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}
        >
          <StarBadge n={r.n} t={t} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
              {info.name}
            </Text>
            <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
              {info.meaning} · {info.ayahs} ayahs
            </Text>
          </View>
          <View style={[styles.resume, { backgroundColor: t.activeBg }]}>
            <Ionicons name="play" size={12} color={t.green} />
            <Text style={[styles.resumeText, { color: t.green }]}>Play</Text>
          </View>
          {close('Remove from favourites', () => removeFav(r.n))}
        </Pressable>
      );
    }
    if (r.kind === 'moment') {
      const { b } = r;
      const where = app.trackById(b.trackId)!;
      return (
        <Pressable
          onPress={() => app.resume(b.trackId, b.position)}
          onLongPress={() => removeMoment(b)}
          style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}
        >
          <StarBadge n={where.track.surah} t={t} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
              {app.label(where.track)}
            </Text>
            <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
              {[app.ayahText(where.track), `saved ${shortDate(b.savedAt).toLowerCase() === 'today' ? 'today' : shortDate(b.savedAt)}`]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <View style={[styles.resume, { backgroundColor: t.activeBg }]}>
            <Ionicons name="play" size={12} color={t.green} />
            <Text style={[styles.resumeText, { color: t.green }]}>{formatTime(b.position)}</Text>
          </View>
          {close('Remove bookmark', () => removeMoment(b))}
        </Pressable>
      );
    }
    const info = surahInfo(r.surah);
    return (
      <Pressable
        onPress={() => app.openReader(r.surah, r.ayah)}
        onLongPress={() => removeAyah(r.surah, r.ayah)}
        style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}
      >
        <StarBadge n={r.surah} t={t} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
            {info.name} · Ayah {r.ayah}
          </Text>
          <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
            {r.surah}:{r.ayah}
          </Text>
        </View>
        <View style={[styles.resume, { backgroundColor: t.activeBg }]}>
          <Ionicons name="book-outline" size={13} color={t.green} />
          <Text style={[styles.resumeText, { color: t.green }]}>Read</Text>
        </View>
        {close('Remove ayah bookmark', () => removeAyah(r.surah, r.ayah))}
      </Pressable>
    );
  };

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      ListHeaderComponent={header}
      onScroll={onScroll}
      onScrollBeginDrag={onScrollBeginDrag}
      scrollEventThrottle={32}
      contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: bottomPad, gap: 8 }}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: t.muted }]}>
          Nothing saved yet.{'\n\n'}Tap ☆ next to a surah to add it to your favourites. Tap the bookmark on the Now playing
          screen to save the exact moment. On the reading page, tap an ayah and choose Bookmark.
        </Text>
      }
      renderItem={({ item }) => render(item)}
    />
  );
}

export function SavedScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10 }}>
      <View style={{ paddingHorizontal: 20, gap: 10, paddingBottom: 10 }}>
        <ScreenHeader t={t} title="Saved" onBack={() => app.navigate('list')} />
        <Text style={[styles.p, { color: t.muted }]}>
          Your favourite surahs, listening moments and bookmarked ayahs. Press and hold an item to remove it.
        </Text>
      </View>
      <SavedList app={app} bottomPad={24 + insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  p: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19 },
  empty: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 21, textAlign: 'center', padding: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1 },
  name: { fontFamily: FONTS.semibold, fontSize: 15 },
  sub: { fontFamily: FONTS.body, fontSize: 12 },
  head: { paddingHorizontal: 6, paddingTop: 10, gap: 2 },
  headTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18 },
  resumeText: { fontFamily: FONTS.bold, fontSize: 13 },
});
