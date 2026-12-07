export type Category = 'Bank' | 'Clinic' | 'Government'; 
export type Coordinates = { latitude: number; longitude: number }; 
export type WaitLevel = 'Low' | 'Medium' | 'High'; 
  
export type Branch = { 
  id: string; 
  name: string; 
  category: Category; 
  address: string; 
  location: Coordinates; 
  distanceKm: number; 
  waitMin: number; 
  rating: number | null; 
  openNow: boolean; 
  hours: string; 
  source: 'google' | 'cache' | 'seed'; 
}; 
export type Slot = { time: string; wait: number; level: WaitLevel }; 
export type PlannedVisit = { id: string; branchId: string; branch: string; dateISO: string; label: string; time: 
string; notificationId: string | null }; 
export type NotificationCategory = 'queue' | 'quiet' | 'reminder'; 
export type AppNotification = { id: string; title: string; description: string; category: NotificationCategory; 
createdAt: number; unread: boolean }; 
export type Preferences = { queueAlerts: boolean; quietBranchAlerts: boolean; visitReminders: boolean }; 
export type SortOrder = 'Recommended' | 'Shortest wait' | 'Nearest'; 
  
// ---- Check-in, Visit History and Profile (Salma's screens) ---- 
export type Visit = { 
  id: string; branchId: string; branch: string; category: Category; service: string; address: string; 
  date: string;          // local calendar date, YYYY-MM-DD 
  arrivedAt: string;     // e.g. '10:15 AM' 
  servedAt: string; 
  actualWait: number;    // minutes the user really waited 
  predictedWait: number; // minutes the model predicted at check-in 
  typicalWait: number;   // typical (average) wait for that branch and day 
}; 
export type NearbyBranch = { id: string; name: string; category: Category; distance: number }; // distance in Smetres 
export type QueueReport = { id: string; branchId: string; queue: number; minutes: number; ago: string }; 
export type Favourite = { id: string; name: string; category: Category }; 
export type ProfilePrefs = { alerts: boolean; bestTime: boolean; reminders: boolean }; 
export type ActiveCheckIn = { 
  id: string; branchId: string; branch: string; category: Category; address: string; 
  startedAt: number; predictedWait: number; typicalWait: number; reminderId: string | null; 
}; 
  
export const BRANCH_NAMES = ['Nasr City Branch', 'New Cairo Branch', 'Maadi Branch', 'Heliopolis Branch'] as 
const; 
export const TIME_SLOTS = ['9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM'] as 
const; 