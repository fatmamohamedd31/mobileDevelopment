import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { openDatabase } from '../data/migrations/database';
import { BranchRepository, IBranchRepository } from '../data/repositories/BranchRepository';
import { NotificationRepository, INotificationRepository } from '../data/repositories/NotificationRepository';
import { VisitRepository, IVisitRepository } from '../data/repositories/VisitRepository';
import { CheckInRepository, ICheckInRepository } from '../data/repositories/CheckInRepository';
import { VisitLogRepository, IVisitLogRepository } from '../data/repositories/VisitLogRepository';
import { ProfileRepository, IProfileRepository } from '../data/repositories/ProfileRepository';
import { RecentSearchRepository, IRecentSearchRepository } from '../data/repositories/RecentSearchRepository';
import { SavedComparisonRepository, ISavedComparisonRepository } from '../data/repositories/SavedComparisonRepository';
import { toAppError } from '../errors/AppError';
type Repos = {
 branches: IBranchRepository;
 visits: IVisitRepository;
 notifications: INotificationRepository;
 checkIns: ICheckInRepository; // Check-in screen
 visitLog: IVisitLogRepository; // Visit History and Profile screens
 profile: IProfileRepository; // Profile screen
 recentSearches: IRecentSearchRepository; // Search screen (recent searches)
 savedComparisons: ISavedComparisonRepository; // Comparison screen (saved comparisons)
};
const Ctx = createContext<Repos | null>(null);
/** Composition root: opens SQLite once and injects repositories into every ViewModel. */
export function AppProvider({ children }: { children: React.ReactNode }) {
 const [repos, setRepos] = useState<Repos | null>(null);
 const [error, setError] = useState<string | null>(null);
 useEffect(() => {
 let alive = true;
 openDatabase()
 .then(db => alive && setRepos({
 branches: new BranchRepository(db) as unknown as IBranchRepository,
 visits: new VisitRepository(db),
 notifications: new NotificationRepository(db),
 checkIns: new CheckInRepository(db),
 visitLog: new VisitLogRepository(db),
 profile: new ProfileRepository(db),
 recentSearches: new RecentSearchRepository(db),
 savedComparisons: new SavedComparisonRepository(db),
 }))
 .catch(e => alive && setError(toAppError(e, 'DATABASE').userMessage));
 return () => { alive = false; };
 }, []);
 if (error) return <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><Text>{error}</Text></View>;
 if (!repos) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
 return <Ctx.Provider value={repos}>{children}</Ctx.Provider>;
}
export function useRepos(): Repos {
 const r = useContext(Ctx);
 if (!r) throw new Error('useRepos must be used inside <AppProvider>');
 return r;
}
