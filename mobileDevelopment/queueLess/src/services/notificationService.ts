import * as Notifications from 'expo-notifications'; 
import { Platform } from 'react-native'; 
import { AppError } from '../errors/AppError'; 
  
Notifications.setNotificationHandler({ 
  handleNotification: async () => ({ 
    shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, 
    shouldPlaySound: false, shouldSetBadge: false, 
  }), 
}); 
  
export async function ensureNotificationPermission(): Promise<void> { 
  if (Platform.OS === 'android') { 
    await Notifications.setNotificationChannelAsync('queue', { 
      name: 'Queue updates', importance: Notifications.AndroidImportance.DEFAULT, 
    }); 
  } 
  const current = await Notifications.getPermissionsAsync(); 
  if (current.granted) return; 
  const asked = await Notifications.requestPermissionsAsync(); 
  if (!asked.granted) throw new AppError('PERMISSION_DENIED'); 
} 
  
/** Schedules a local reminder `minutesBefore` the visit. Returns the notification id. */ 
export async function scheduleVisitReminder( 
  title: string, body: string, visitAt: Date, minutesBefore = 60, 
): Promise<string | null> { 
  const fireAt = new Date(visitAt.getTime() - minutesBefore * 60_000); 
  if (fireAt.getTime() <= Date.now()) return null; // too late to remind, not an error 
  try { 
    await ensureNotificationPermission(); 
    return await Notifications.scheduleNotificationAsync({ 
      content: { title, body }, 
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: 'queue' }, 
    }); 
  } catch (e) { 
    throw e instanceof AppError ? e : new AppError('NOTIFICATION', e); 
  } 
} 
  
export async function cancelReminder(id: string | null): Promise<void> { 
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined); 
} 
  
export async function notifyNow(title: string, body: string): Promise<void> { 
  try { 
    await ensureNotificationPermission(); 
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null }); 
  } catch (e) { throw e instanceof AppError ? e : new AppError('NOTIFICATION', e); } 
} 
  
/** Local notification `seconds` from now (used by the check-in reminder). Returns the id, or null if seconds < 1. 
*/ 
export async function scheduleIn(title: string, body: string, seconds: number): Promise<string | null> { 
  if (seconds < 1) return null; 
  try { 
    await ensureNotificationPermission(); 
    return await Notifications.scheduleNotificationAsync({ 
      content: { title, body }, 
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'queue' }, 
    }); 
  } catch (e) { throw e instanceof AppError ? e : new AppError('NOTIFICATION', e); } 
} 