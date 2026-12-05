import { useCallback, useEffect, useMemo, useState } from 'react'; 
import { useRepos } from '../context/AppProvider'; 
import { ensureNotificationPermission } from '../services/notificationService'; 
import { toAppError } from '../errors/AppError'; 
import type { AppNotification, Preferences } from '../models/types'; 
  
export function useNotificationsViewModel() { 
  const { notifications: repo } = useRepos(); 
  const [items, setItems] = useState<AppNotification[]>([]); 
 const [prefs, setPrefs] = useState<Preferences>({ queueAlerts: true, quietBranchAlerts: true, visitReminders: 
true }); 
  const [filter, setFilter] = useState<'All' | 'Unread'>('All'); 
  const [error, setError] = useState<string | null>(null); 
  
  const load = useCallback(async () => { 
    try { setItems(await repo.list()); setPrefs(await repo.getPreferences()); setError(null); } 
    catch (e) { setError(toAppError(e).userMessage); } 
  }, [repo]); 
  useEffect(() => { load(); }, [load]); 
  
  const markAllRead = async () => { 
    const before = items; 
    setItems(items.map(n => ({ ...n, unread: false }))); // optimistic 
    try { await repo.markAllRead(); } catch (e) { setItems(before); setError(toAppError(e).userMessage); } 
  }; 
  
  const markRead = async (id: string) => { 
    const before = items; 
    setItems(items.map(n => (n.id === id ? { ...n, unread: false } : n))); // optimistic 
    try { await repo.markRead(id); } catch (e) { setItems(before); setError(toAppError(e).userMessage); } 
  }; 
  
  /** Toggling an alert ON asks the OS for notification permission first. */ 
  const toggle = async (key: keyof Preferences, value: boolean) => { 
    try { 
      if (value) await ensureNotificationPermission(); 
      setPrefs(p => ({ ...p, [key]: value })); 
      await repo.setPreference(key, value); 
      setError(null); 
    } catch (e) { 
      setPrefs(p => ({ ...p, [key]: !value })); 
      setError(toAppError(e, 'NOTIFICATION').userMessage); 
    } 
  }; 
  
  const visible = useMemo(() => items.filter(n => filter === 'All' || n.unread), [items, filter]); 
  return { visible, unreadCount: items.filter(n => n.unread).length, prefs, toggle, filter, setFilter, 
markAllRead, markRead, error, refresh: load }; 
} 