// Migration 2: tables for Check-in, Visit History and Profile. Applied after Laila's migration 1
// by openDatabase() (src/data/database.ts) through PRAGMA user_version.
export const ACTIVITY_MIGRATION = `
   CREATE TABLE IF NOT EXISTS visit_log (
     id TEXT PRIMARY KEY NOT NULL, branch_id TEXT NOT NULL, branch TEXT NOT NULL,
     category TEXT NOT NULL CHECK (category IN ('Bank','Clinic','Government')),
     service TEXT NOT NULL, address TEXT NOT NULL, date_iso TEXT NOT NULL,
     arrived_at TEXT NOT NULL, served_at TEXT NOT NULL,
     actual_wait INTEGER NOT NULL, predicted_wait INTEGER NOT NULL, typical_wait INTEGER NOT NULL,
     sample INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS checkins (
     id TEXT PRIMARY KEY NOT NULL, branch_id TEXT NOT NULL, branch TEXT NOT NULL,
     category TEXT NOT NULL, address TEXT NOT NULL, started_at INTEGER NOT NULL,
     predicted_wait INTEGER NOT NULL, typical_wait INTEGER NOT NULL, reminder_id TEXT,
     status TEXT NOT NULL CHECK (status IN ('waiting','done')), served_at INTEGER);
   CREATE TABLE IF NOT EXISTS queue_reports (
     id TEXT PRIMARY KEY NOT NULL, branch_id TEXT NOT NULL, queue INTEGER NOT NULL,
     wait_min INTEGER NOT NULL, shared INTEGER NOT NULL, created_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS favourites (
     id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, added_at INTEGER NOT NULL); `;

// Migration 3 (Lab 6, offline sync): a report waits with synced = 0 until Supabase has it, then becomes synced = 1.
export const SYNC_MIGRATION = `
   ALTER TABLE queue_reports ADD COLUMN synced INTEGER NOT NULL DEFAULT 0; `;

// Migration 4 (Lab 6, offline sync): Visit History and Favourites also wait with synced = 0 until Supabase has them.
export const SYNC_ACTIVITY_MIGRATION = `
   ALTER TABLE visit_log ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE favourites ADD COLUMN synced INTEGER NOT NULL DEFAULT 0; `;


// Migration 5 (Lab 6, offline sync for the other screens): planned visits, alerts and settings wait with synced = 0 until Supabase has them.
// Two new small tables keep the recent searches (Search screen) and the saved comparisons (Comparison screen).
export const SYNC_TEAM_MIGRATION = `
   ALTER TABLE visits ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE notifications ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE preferences ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE IF NOT EXISTS recent_searches (
     id TEXT PRIMARY KEY NOT NULL, query TEXT NOT NULL, searched_at INTEGER NOT NULL, synced INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE IF NOT EXISTS saved_comparisons (
     id TEXT PRIMARY KEY NOT NULL, best_id TEXT NOT NULL, best_name TEXT NOT NULL, other_id TEXT NOT NULL, other_name TEXT NOT NULL,
     saved_min INTEGER NOT NULL, saved_at INTEGER NOT NULL, synced INTEGER NOT NULL DEFAULT 0); `;
