// Short vibrations for counters (tasbeeh, azkar) and the Qibla screen.
// On Android a direct vibration is used: the "touch feedback" kind (expo-haptics impact) depends on the
// phone's touch-vibration setting and is often skipped on quick taps, so it felt random to users.
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

/** One light tick for every tap. */
export function tick() {
  if (Platform.OS === 'android') Vibration.vibrate(20);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A double buzz when a count or round is complete. */
export function done() {
  if (Platform.OS === 'android') Vibration.vibrate([0, 45, 70, 45]);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
