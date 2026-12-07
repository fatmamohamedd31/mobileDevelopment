/* Haptics (a phone feature, Lab 7): a short vibration that confirms what the user just did.
   Note: an iPhone in Low Power Mode (yellow battery) turns the Taptic Engine off, so nothing is felt.
   Every call is wrapped in try/catch, so a phone or browser without vibration never crashes the app. */
import * as Haptics from 'expo-haptics';

// Runs one haptic call and ignores any failure (haptics are a nice extra, never a requirement).
const safe = (run: () => Promise<void>) => {
  try {
    run().catch((e) => {
      if (__DEV__) console.warn('Haptics failed:', e); // dev only
    });
  } catch (e) {
    if (__DEV__) console.warn('Haptics failed:', e);
  }
};

/** A small "tick" when the user chooses something (a branch, a filter chip, a switch). */
export const tapFeedback = () => safe(() => Haptics.selectionAsync());

/** A light press when the user taps a button. */
export const pressFeedback = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** A "done" buzz when something worked (checked in, report sent, visit saved). */
export const successFeedback = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

/** A warning buzz when the user is about to do something serious (log out) or a notice appears. */
export const warningFeedback = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
