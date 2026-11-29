// Share a verse, ayah or dua: shows the picture card first, then "Share picture" (an image for WhatsApp
// status and chats) or "Share text" (with the tappable Play Store link). The card ends with a line inviting
// people to the app.
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_NAME } from '../config';
import { QURAN_FONT } from '../quran';
import { INVITE, ShareItem, shareText } from '../share';
import { FONTS, Theme } from '../theme';

const CAP = 1.2;

export function ShareSheet({ t, item, onClose }: { t: Theme; item: ShareItem | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const card = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any -- the native view captured as the picture
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!item) return null;

  const sharePicture = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: item.kind });
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  const shareAsText = () => Share.share({ message: shareText(item) }).catch(() => {});

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: t.sheet, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.handle, { backgroundColor: t.line }]} />
        <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: 4 }} showsVerticalScrollIndicator={false}>
          {/* the picture that is shared */}
          <View ref={card} collapsable={false} style={styles.card}>
            <Text maxFontSizeMultiplier={CAP} style={styles.kind}>
              {item.kind.toUpperCase()}
            </Text>
            {!!item.title && (
              <Text maxFontSizeMultiplier={CAP} style={styles.title}>
                {item.title}
              </Text>
            )}
            <Text maxFontSizeMultiplier={CAP} style={[styles.ar, item.quranFont && { fontFamily: QURAN_FONT }]}>
              {item.ar}
            </Text>
            {!!item.ur && (
              <Text maxFontSizeMultiplier={CAP} style={styles.ur}>
                {item.ur}
              </Text>
            )}
            {!!item.en && (
              <Text maxFontSizeMultiplier={CAP} style={styles.en}>
                {item.en}
              </Text>
            )}
            <Text maxFontSizeMultiplier={CAP} style={styles.ref}>
              {item.ref}
            </Text>
            <View style={styles.rule} />
            <Text maxFontSizeMultiplier={CAP} style={styles.invite}>
              {INVITE.replace(` ${APP_NAME}`, '')}
            </Text>
            <Text maxFontSizeMultiplier={CAP} style={styles.app}>
              {APP_NAME} · free on Google Play
            </Text>
          </View>
        </ScrollView>
        {failed && (
          <Text maxFontSizeMultiplier={CAP} style={[styles.note, { color: t.muted }]}>
            Could not make the picture. Please share as text.
          </Text>
        )}
        <View style={styles.row}>
          <Pressable onPress={sharePicture} disabled={busy} style={[styles.btn, { backgroundColor: t.header }]} accessibilityLabel="Share as a picture">
            {busy ? <ActivityIndicator color={t.gold} /> : <Ionicons name="image-outline" size={18} color={t.gold} />}
            <Text maxFontSizeMultiplier={CAP} style={[styles.btnText, { color: t.headerText }]}>
              Share picture
            </Text>
          </Pressable>
          <Pressable onPress={shareAsText} style={[styles.btn, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }]} accessibilityLabel="Share as text with the app link">
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={t.green} />
            <Text maxFontSizeMultiplier={CAP} style={[styles.btnText, { color: t.text }]}>
              Share text
            </Text>
          </Pressable>
        </View>
        <Text maxFontSizeMultiplier={CAP} style={[styles.note, { color: t.muted }]}>
          The text includes the app's Play Store link.
        </Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '92%', paddingHorizontal: 18, paddingTop: 10, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: 12 },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center' },
  card: { width: 340, padding: 22, borderRadius: 22, backgroundColor: '#0E3B2C', alignItems: 'center', gap: 12 },
  kind: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1.2, color: '#D4AF63', textAlign: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 16, color: '#CFE0D5', textAlign: 'center' },
  ar: { fontFamily: FONTS.arabic, fontSize: 22, lineHeight: 42, color: '#F3DB9C', textAlign: 'center', writingDirection: 'rtl' },
  ur: { fontFamily: FONTS.urdu, fontSize: 13.5, lineHeight: 30, color: '#F7F3EA', textAlign: 'center', writingDirection: 'rtl' },
  en: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, color: '#E4ECE7', textAlign: 'center' },
  ref: { fontFamily: FONTS.semibold, fontSize: 12, color: '#D4AF63' },
  rule: { width: 60, height: 1, backgroundColor: 'rgba(212,175,99,0.5)' },
  invite: { fontFamily: FONTS.body, fontSize: 11.5, color: '#CFE0D5', textAlign: 'center' },
  app: { fontFamily: FONTS.semibold, fontSize: 12, color: '#F7F3EA', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, minHeight: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  note: { fontFamily: FONTS.body, fontSize: 12, textAlign: 'center' },
});
