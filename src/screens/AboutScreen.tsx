// About Quran Safar: mission, what we offer, promise, credits, email and share.
import { Ionicons } from '@expo/vector-icons';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_VERSION, FEEDBACK_EMAIL, INSTALL_LINK, PRIVACY_URL } from '../config';
import { FONTS } from '../theme';
import { AppCtx } from '../types';

export function AboutScreen({ app }: { app: AppCtx }) {
  const { t } = app;
  const insets = useSafeAreaInsets();

  const shareApp = () =>
    Share.share({
      message: `Assalamu alaikum! Listen to the Holy Quran with Urdu translation — free, no ads.\n\nQuran Safar – Urdu Tarjuma (Android):\n${INSTALL_LINK}`,
    }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.header, { backgroundColor: t.header, paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={() => app.navigate('list')}
          accessibilityLabel="Back"
          style={[styles.back, { top: insets.top + 12, borderColor: t.headerLine }]}
        >
          <Ionicons name="chevron-back" size={22} color={t.headerText} />
        </Pressable>
        <Image source={require('../../assets/icon.png')} style={styles.icon} accessibilityLabel="Quran Safar icon" />
        <Text style={[styles.name, { color: t.headerText }]}>Quran Safar</Text>
        <Text style={[styles.version, { color: t.headerMuted }]}>Urdu Tarjuma · Version {APP_VERSION}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}>
        <Section t={t} title="OUR MISSION">
          <Text style={[styles.p, { color: t.text }]}>
            To help every Urdu-speaking Muslim listen to the Holy Quran and understand its message anytime, anywhere, even without internet.
          </Text>
        </Section>
        <Section t={t} title="WHAT WE OFFER">
          {[
            'Complete Quran recitation by Shaykh Abdur Rahman Al-Sudais and Shaykh Saud Al-Shuraim',
            'Urdu translation by Fateh Muhammad Jalandhari after every ayah',
            '55 duas from the Quran, with Arabic text from Tanzil.net, Urdu translation by Fateh Muhammad Jalandhari and English translation by Saheeh International',
            'Read the Quran in Indo-Pak script, with the Indo-Pak text and font by Ayman Siddiqui and R. Siddiqua (QuranWBW.com and Quran.com), Urdu by Fateh Muhammad Jalandhari and English by Saheeh International (via Tanzil.net)',
            'Ten Arabic reciters, ayah by ayah, with the ayah being recited highlighted: Mishary Rashid Alafasy, Abdur-Rahman As-Sudais, Sa\'ud Ash-Shuraym, Maher Al-Muaiqly, Mahmoud Khalil Al-Husary, Mohamed Siddiq Al-Minshawi, Abdul Basit Abdus-Samad, Abu Bakr Ash-Shaatree, Ahmed ibn Ali Al-Ajamy and Hani Ar-Rifai (audio from the Islamic Network, alquran.cloud). The verse of the day uses the same audio',
            'Prayer times calculated on your phone with the open-source adhan library (Karachi method, Hanafi Asr)',
            "Tafseer to read: Urdu – Tafsir as-Sa'di, from QuranEnc.com (version 1.0.0); English – Al-Mukhtasar fi Tafsir al-Quran, Tafsir Center for Quranic Studies (tafsir.net), CC BY 4.0. Shown exactly as published",
            "Morning and evening azkar from Hisn al-Muslim by Sa'id al-Qahtani, via the open 'Morning and Evening Adhkar DB', © 2024 Seen Arabic (MIT licence)",
            'Offline listening, bookmarks, notes, Qibla direction, Tasbeeh, a daily streak and the Islamic date',
          ].map((line) => (
            <View key={line} style={styles.bullet}>
              <Text style={[styles.p, { color: t.goldText }]}>•</Text>
              <Text style={[styles.p, { color: t.text, flex: 1 }]}>{line}</Text>
            </View>
          ))}
        </Section>
        <Section t={t} title="OUR PROMISE">
          <Text style={[styles.p, { color: t.text }]}>
            Quran Safar is, and will always remain, free with no ads, no sign-up and no personal data collected. It is a non-profit effort
            made for the pleasure of Allah alone.
          </Text>
        </Section>

        <View style={styles.divider} accessible={false}>
          <View style={[styles.rule, { backgroundColor: t.gold }]} />
          <View style={styles.starBox}>
            <View style={[styles.star, { borderColor: t.gold }]} />
            <View style={[styles.star, { borderColor: t.gold, transform: [{ rotate: '45deg' }] }]} />
          </View>
          <View style={[styles.rule, { backgroundColor: t.gold }]} />
        </View>

        <Section t={t} title="ABOUT ME">
          <Text style={[styles.p, { color: t.text }]}>
            Assalamu alaikum, I am Aisha, from Bangalore, India. I am a software engineer, and like many of you, a good part of my day goes
            in the daily commute. I wanted to spend that time with the Quran, listening to it and understanding its meaning in Urdu. That
            is how Quran Safar began.
          </Text>
          <Text style={[styles.p, { color: t.text }]}>
            I am not a scholar, only a practising Muslim trying to stay close to the Book of Allah. Any good in this app is from Allah, and
            any shortcoming is mine.
          </Text>
        </Section>
        <Section t={t} title="DEDICATION">
          <Text style={[styles.p, { color: t.text }]}>
            This app is dedicated to my beloved parents and my family, whose love, sacrifices and duas made me who I am.
          </Text>
          <View style={[styles.duaBox, { backgroundColor: t.segment, borderColor: t.line }]}>
            <Text style={[styles.p, { color: t.goldText, fontStyle: 'italic' }]}>Rabbir-ḥamhumā kamā rabbayānī ṣaghīrā</Text>
            <Text style={[styles.p, { color: t.text }]}>“My Lord, have mercy on them as they raised me when I was small.”</Text>
            <Text style={[styles.duaRef, { color: t.goldText }]}>Al-Isra 17:24</Text>
          </View>
        </Section>

        <View style={[styles.quote, { backgroundColor: t.activeBg }]}>
          <Text style={[styles.quoteText, { color: t.text }]}>“The best among you are those who learn the Quran and teach it.”</Text>
          <Text style={[styles.quoteSrc, { color: t.green }]}>Sahih al-Bukhari</Text>
        </View>
        <Text style={[styles.p, { color: t.muted }]}>Feedback and suggestions are always welcome.</Text>

        <View style={styles.buttons}>
          <Pressable
            onPress={() => Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('Quran Safar')}`).catch(() => app.navigate('feedback'))}
            style={[styles.btn, { backgroundColor: t.playBg }]}
          >
            <Ionicons name="mail-outline" size={18} color={t.playIcon} />
            <Text style={[styles.btnText, { color: t.playIcon }]}>Email us</Text>
          </Pressable>
          <Pressable onPress={shareApp} style={[styles.btn, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }]}>
            <Ionicons name="share-social-outline" size={18} color={t.text} />
            <Text style={[styles.btnText, { color: t.text }]}>Share app</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={app.openIntro}
          style={[styles.btn, { flex: 0, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, alignSelf: 'stretch' }]}
        >
          <Ionicons name="help-circle-outline" size={18} color={t.text} />
          <Text style={[styles.btnText, { color: t.text }]}>How to use the app</Text>
        </Pressable>

        <Text
          onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})}
          accessibilityRole="link"
          style={[styles.small, { color: t.muted, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 8 }]}
        >
          Privacy policy
        </Text>
      </ScrollView>
    </View>
  );
}

function Section({ t, title, children }: { t: AppCtx['t']; title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.h, { color: t.goldText }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', paddingBottom: 24, gap: 8, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  back: { position: 'absolute', left: 20, width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 88, height: 88, borderRadius: 24 },
  name: { fontFamily: FONTS.display, fontSize: 26 },
  version: { fontFamily: FONTS.body, fontSize: 13 },
  h: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 1 },
  p: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 21 },
  bullet: { flexDirection: 'row', gap: 8 },
  quote: { padding: 14, borderRadius: 14, gap: 4 },
  quoteText: { fontFamily: FONTS.display, fontSize: 16, lineHeight: 23 },
  quoteSrc: { fontFamily: FONTS.medium, fontSize: 12 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { flex: 1, height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 },
  rule: { flex: 1, height: 1, opacity: 0.6 },
  starBox: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  star: { position: 'absolute', width: 11, height: 11, borderWidth: 1.3 },
  duaBox: { marginTop: 4, padding: 14, borderRadius: 14, borderWidth: 1, gap: 6 },
  duaRef: { fontFamily: FONTS.semibold, fontSize: 12 },
  small: { fontFamily: FONTS.body, fontSize: 12, lineHeight: 16 },
});
