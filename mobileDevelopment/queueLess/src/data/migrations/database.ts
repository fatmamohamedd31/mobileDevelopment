import * as SQLite from 'expo-sqlite'; 
import { AppError } from '../../errors/AppError'; 
import { ACTIVITY_MIGRATION, SYNC_MIGRATION, SYNC_ACTIVITY_MIGRATION, SYNC_TEAM_MIGRATION } from './activity'; 
  
export type Db = SQLite.SQLiteDatabase; 
const MIGRATIONS: string[] = [ 
  `CREATE TABLE IF NOT EXISTS visits ( 
     id TEXT PRIMARY KEY NOT NULL, branch_id TEXT NOT NULL, branch TEXT NOT NULL, 
     date_iso TEXT NOT NULL, label TEXT NOT NULL, time TEXT NOT NULL, notification_id TEXT, 
     created_at INTEGER NOT NULL, 
     UNIQUE(branch, date_iso, time)); 
   CREATE TABLE IF NOT EXISTS notifications ( 
     id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, 
     category TEXT NOT NULL CHECK (category IN ('queue','quiet','reminder')), 
     created_at INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 1); 
   CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL); 
   CREATE TABLE IF NOT EXISTS branch_cache ( 
     id TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL, cached_at INTEGER NOT NULL);`, 
  ACTIVITY_MIGRATION, // migration 2 (Salma): visit_log, checkins, queue_reports, favourites 
  SYNC_MIGRATION, // migration 3 (Salma): queue_reports.synced for offline sync (Lab 6) 
  SYNC_ACTIVITY_MIGRATION, // migration 4 (Salma): visit_log.synced and favourites.synced 
  SYNC_TEAM_MIGRATION, // migration 5 (Salma): synced flags for visits, notifications, preferences + recent_searches, saved_comparisons 
]; 
  
/** Opens the DB and applies pending migrations using PRAGMA user_version. */ 
export async function openDatabase(): Promise<Db> { 
  try { 
    const db = await SQLite.openDatabaseAsync('queueless.db'); 
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;'); 
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'); 
    const current = row?.user_version ?? 0; 
    for (let v = current; v < MIGRATIONS.length; v++) { 
      await db.withTransactionAsync(async () => { 
        await db.execAsync(MIGRATIONS[v]); 
        await db.execAsync(`PRAGMA user_version = ${v + 1}`); 
      }); 
    } 
    return db; 
  } catch (e) { throw new AppError('DATABASE', e); } 
} 