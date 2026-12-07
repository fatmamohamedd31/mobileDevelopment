import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export type Screen =
  | 'home'
  | 'search'
  | 'branch'
  | 'queue'
  | 'compare'
  | 'trends'
  | 'bestTime'
  | 'planner'
  | 'notifications'
  | 'checkIn'
  | 'history'
  | 'profile';

const ink = '#172D2A';
const muted = '#75817C';
const green = '#1D6B59';
const pale = '#E8F2EC';

const branches = [
  { name: 'NBE — Zamalek', category: 'Bank · 3 services', wait: '12 min', distance: '0.8 km', status: 'Moving well', color: '#27806B', icon: 'bank' as const },
  { name: 'Cairo Medical Center', category: 'Clinic · 5 services', wait: '28 min', distance: '1.4 km', status: 'A little busy', color: '#D69252', icon: 'hospital-building' as const },
  { name: 'Dokki Civil Registry', category: 'Government · 4 services', wait: '18 min', distance: '2.1 km', status: 'Moving well', color: '#607EAE', icon: 'office-building' as const },
];

function IconButton({ name, onPress }: { name: keyof typeof Ionicons.glyphMap; onPress?: () => void }) {
  return <TouchableOpacity onPress={onPress} style={styles.iconButton}><Ionicons name={name} size={20} color={ink} /></TouchableOpacity>;
}

function Header({ title, subtitle, right }: { title: string; subtitle: string; right?: React.ReactNode }) {
  return <View style={styles.header}><View><Text style={styles.eyebrow}>{subtitle}</Text><Text style={styles.pageTitle}>{title}</Text></View>{right}</View>;
}

function SearchBox({ value, onChange, onFocus, placeholder = 'Service, branch or area' }: { value: string; onChange?: (v: string) => void; onFocus?: () => void; placeholder?: string }) {
  return <View style={styles.searchBox}><Ionicons name="search" size={19} color={green} /><TextInput value={value} onChangeText={onChange} onFocus={onFocus} placeholder={placeholder} placeholderTextColor="#94A09A" style={styles.searchInput} /><Ionicons name="options-outline" size={20} color={green} /></View>;
}

function WaitPill({ wait }: { wait: string }) {
  return <View style={styles.waitPill}><View style={styles.liveDot} /><Text style={styles.waitText}>{wait}</Text></View>;
}

function BranchCard({ branch, onPress }: { branch: typeof branches[number]; onPress: () => void }) {
  return <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={styles.branchCard}>
    <View style={[styles.branchIcon, { backgroundColor: branch.color + '18' }]}><MaterialCommunityIcons name={branch.icon} size={23} color={branch.color} /></View>
    <View style={styles.branchMain}><View style={styles.branchTitleRow}><Text style={styles.branchName}>{branch.name}</Text><Ionicons name="chevron-forward" size={17} color="#98A29D" /></View><Text style={styles.branchMeta}>{branch.category}  ·  {branch.distance}</Text><View style={styles.branchBottom}><View style={styles.statusLine}><View style={[styles.smallDot, { backgroundColor: branch.color }]} /><Text style={[styles.statusText, { color: branch.color }]}>{branch.status}</Text></View><WaitPill wait={branch.wait} /></View></View>
  </TouchableOpacity>;
}

function BottomNav({ active, onSelect }: { active: Screen; onSelect: (s: Screen) => void }) {
  const items: { id: Screen; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { id: 'home', icon: 'home-outline', label: 'Home' },
    { id: 'search', icon: 'search-outline', label: 'Explore' },
    { id: 'branch', icon: 'map-outline', label: 'Branch' },
    // To give Profile its own tab, uncomment the next line:
    // { id: 'profile', icon: 'person-outline', label: 'Profile' },
  ];

  // Any screen that is not a tab (queue, compare, trends, bestTime, planner,
  // notifications, checkIn, history, profile, ...) highlights the Home tab.
  const activeTab: Screen = items.some(item => item.id === active) ? active : 'home';

  return <View style={styles.bottomNav}>{items.map(item => <TouchableOpacity key={item.id} onPress={() => onSelect(item.id)} style={styles.navItem}><Ionicons name={item.icon} size={21} color={activeTab === item.id ? green : '#9AA49F'} /><Text style={[styles.navLabel, activeTab === item.id && styles.navLabelActive]}>{item.label}</Text>{activeTab === item.id && <View style={styles.navMarker} />}</TouchableOpacity>)}</View>;
}

export { IconButton, Header, SearchBox, WaitPill, BranchCard, BottomNav };
export { styles, ink, muted, green, pale, branches };

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F7F2' }, content: { paddingHorizontal: 22, paddingTop: 15, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }, eyebrow: { color: '#87938D', fontSize: 10, letterSpacing: 1.5, fontWeight: '700', marginBottom: 6 }, pageTitle: { color: ink, fontSize: 23, letterSpacing: -0.6, fontWeight: '700' }, iconButton: { height: 42, width: 42, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EDF0E9' },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7, marginBottom: 19, gap: 5 }, locationText: { fontSize: 12, color: '#61716A', fontWeight: '600', marginRight: 1 },
  hero: { backgroundColor: '#1C5B4D', borderRadius: 23, minHeight: 174, padding: 19, flexDirection: 'row', overflow: 'hidden', marginBottom: 15 }, heroText: { flex: 1, zIndex: 1 }, heroOverline: { color: '#B7D6C5', fontSize: 9, letterSpacing: 1.35, fontWeight: '700', marginBottom: 8 }, heroTitle: { color: '#FFFFFF', fontSize: 27, lineHeight: 29, fontWeight: '700', letterSpacing: -0.8 }, heroCopy: { color: '#D2E5D9', fontSize: 11, marginTop: 9 }, heroArt: { width: 104, alignItems: 'center', justifyContent: 'center' }, clockFace: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#337160', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#568978' }, clockLabel: { color: '#FFFFFF', fontWeight: '700', fontSize: 12, marginTop: -1 }, heroSpark: { position: 'absolute', top: 8, right: 3 },
  searchBox: { height: 53, borderRadius: 16, paddingHorizontal: 15, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: '#E8ECE5', marginBottom: 24 }, searchInput: { flex: 1, color: ink, fontSize: 13, paddingVertical: 0 }, sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 3 }, sectionTitle: { fontSize: 16, color: ink, fontWeight: '700', letterSpacing: -0.25 }, sectionSub: { color: '#929D97', fontSize: 11, marginTop: 3 }, link: { color: green, fontWeight: '700', fontSize: 12 },
  categories: { flexDirection: 'row', gap: 12, marginBottom: 25 }, category: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EDF0E9', borderRadius: 17, paddingVertical: 13, alignItems: 'center' }, categoryIcon: { width: 43, height: 43, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }, categoryLabel: { color: '#354740', fontSize: 11, fontWeight: '600' }, mapLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  branchCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9EDE6', borderRadius: 17, padding: 13, flexDirection: 'row', gap: 11, marginBottom: 10 }, branchIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, branchMain: { flex: 1 }, branchTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, branchName: { color: ink, fontSize: 13, fontWeight: '700', flex: 1 }, branchMeta: { color: '#8B9690', fontSize: 10, marginTop: 4 }, branchBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }, statusLine: { flexDirection: 'row', alignItems: 'center', gap: 5 }, smallDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#27806B' }, statusText: { fontSize: 10, fontWeight: '600' }, waitPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EDF5EF', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 9 }, liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#31836D' }, waitText: { color: '#28614F', fontSize: 10, fontWeight: '700' },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, padding: 12, backgroundColor: '#EEF2EB', borderRadius: 15 }, recentIcon: { width: 34, height: 34, backgroundColor: '#DDE9DE', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, recentTitle: { color: ink, fontSize: 11, fontWeight: '700' }, recentSub: { color: '#829089', fontSize: 10, marginTop: 3 },
  queueTools: { gap: 8, marginBottom: 14 }, queueTool: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9EDE6', borderRadius: 15, padding: 10 }, queueToolIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#EAF2EB', alignItems: 'center', justifyContent: 'center' }, queueToolTitle: { color: ink, fontSize: 11, fontWeight: '700', width: 83 }, queueToolSub: { color: '#87938D', fontSize: 10, flex: 1 },
  bottomNav: { height: 68, backgroundColor: '#FFFFFF', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#EBEEE8', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 18 }, navItem: { alignItems: 'center', justifyContent: 'center', width: 70, height: 60, gap: 3 }, navLabel: { color: '#98A29C', fontSize: 9, fontWeight: '600' }, navLabelActive: { color: green }, navMarker: { width: 14, height: 2, backgroundColor: green, borderRadius: 2, position: 'absolute', bottom: 0 },
  filterHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -5, marginBottom: 10 }, filterButton: { flexDirection: 'row', alignItems: 'center', gap: 5, borderColor: '#DCE7DF', borderWidth: 1, backgroundColor: '#FDFEFC', borderRadius: 11, paddingHorizontal: 10, paddingVertical: 7 }, filterText: { color: green, fontSize: 11, fontWeight: '700' }, filterBadge: { backgroundColor: green, width: 16, height: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }, filterBadgeText: { color: 'white', fontSize: 9, fontWeight: '700' }, chipScroll: { flexGrow: 0, marginBottom: 14 }, chip: { paddingHorizontal: 15, paddingVertical: 9, backgroundColor: '#FFFFFF', borderColor: '#E6EBE4', borderWidth: 1, borderRadius: 20, marginRight: 8 }, chipActive: { backgroundColor: green, borderColor: green }, chipText: { color: '#6C7972', fontSize: 11, fontWeight: '600' }, chipTextActive: { color: '#FFFFFF' }, filterSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EAF1E9', paddingHorizontal: 11, paddingVertical: 10, borderRadius: 12, marginBottom: 18 }, filterSummaryText: { color: '#557264', fontSize: 10, fontWeight: '600' }, summaryDivider: { width: 1, height: 14, backgroundColor: '#C8D8CC', marginHorizontal: 3 }, resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 }, resultCount: { fontSize: 12, color: ink, fontWeight: '700' }, sortRow: { flexDirection: 'row', alignItems: 'center', gap: 3 }, sortText: { fontSize: 10, color: green, fontWeight: '600' }, empty: { padding: 40, alignItems: 'center' }, emptyTitle: { color: ink, fontWeight: '700', fontSize: 15, marginTop: 10 }, emptyCopy: { color: muted, fontSize: 12, marginTop: 4 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, detailEyebrow: { color: '#819089', letterSpacing: 1.5, fontSize: 10, fontWeight: '700' }, detailHero: { backgroundColor: '#FFFFFF', borderRadius: 19, borderWidth: 1, borderColor: '#E9EDE6', padding: 16, marginBottom: 12 }, detailTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }, openBadge: { flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#EAF4ED', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 }, openText: { color: '#32735D', fontSize: 9, fontWeight: '700', letterSpacing: 0.5 }, detailTitle: { color: ink, fontSize: 21, fontWeight: '700', letterSpacing: -0.5 }, detailAddress: { color: '#77857D', fontSize: 12, marginTop: 4 }, ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 }, rating: { color: ink, fontWeight: '700', fontSize: 11 }, ratingMuted: { color: '#88948E', fontSize: 10 },
  waitCard: { backgroundColor: '#1D5C4D', borderRadius: 19, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 19 }, waitCaption: { color: '#B9D7C7', fontSize: 9, fontWeight: '700', letterSpacing: 1.2 }, waitBig: { color: '#FFFFFF', fontSize: 34, fontWeight: '700', letterSpacing: -1.2, marginTop: 3 }, waitUnit: { fontSize: 15, letterSpacing: 0, fontWeight: '600' }, waitNote: { color: '#D2E4D9', fontSize: 10, marginTop: 2 }, waitGraphic: { alignItems: 'flex-end', width: 111 }, queueLine: { width: 104, height: 6, borderRadius: 4, backgroundColor: '#658B7B', overflow: 'hidden' }, queueSegment: { height: 6, backgroundColor: '#BDE2CA', borderRadius: 4 }, queueTag: { color: '#D8E9DD', fontSize: 9, fontWeight: '700', letterSpacing: 0.5, marginTop: 9 }, queueUpdated: { color: '#ADC9B9', fontSize: 9, marginTop: 3 },
  today: { color: '#8E9A93', fontSize: 9, letterSpacing: 1, fontWeight: '700' }, outlook: { backgroundColor: '#FFFFFF', borderColor: '#E8ECE5', borderWidth: 1, borderRadius: 17, padding: 13, marginBottom: 18 }, outlookBest: { backgroundColor: '#F8F3E8', borderRadius: 13, padding: 11, position: 'relative' }, bestLabel: { color: '#9A7942', fontSize: 9, fontWeight: '700', letterSpacing: 0.8, marginLeft: 23, marginTop: -15 }, bestTime: { color: '#58482F', fontSize: 15, fontWeight: '700', marginTop: 9 }, bestWait: { color: '#8B7958', fontSize: 10, marginTop: 3 }, miniChart: { marginTop: 14 }, chartLabel: { color: '#87938D', fontSize: 8, letterSpacing: 1, fontWeight: '700' }, bars: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 56, marginTop: 6 }, barCol: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'flex-end', gap: 3 }, bar: { width: 13, borderRadius: 4 }, barTime: { color: '#9AA49E', fontSize: 8 },
  services: { backgroundColor: '#FFFFFF', borderColor: '#E8ECE5', borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, marginBottom: 12 }, serviceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F2ED', gap: 9 }, serviceBullet: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#EDF4EE', alignItems: 'center', justifyContent: 'center' }, serviceName: { flex: 1, color: '#354740', fontSize: 11, fontWeight: '600' }, serviceWait: { color: '#71867A', fontSize: 10, fontWeight: '600' }, infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderColor: '#E9EDE6', borderWidth: 1, borderRadius: 14, padding: 11, marginBottom: 8 }, infoIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#EAF2EB', alignItems: 'center', justifyContent: 'center' }, infoTitle: { color: ink, fontSize: 11, fontWeight: '700' }, infoSub: { color: '#829089', fontSize: 10, marginTop: 3 }, planButton: { backgroundColor: green, height: 49, borderRadius: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 6 }, planText: { color: 'white', fontSize: 13, fontWeight: '700' },
});