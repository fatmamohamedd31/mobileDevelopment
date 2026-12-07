import React from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, green, styles } from '../../../ui';
import { useBranchDetailsViewModel } from '../../../viewmodels/useBranchDetailsViewModel';
import { waitLevel } from '../../../utils/queueAnalytics';
import type { Category } from '../../../models/types';
type Props = { goBack: () => void; branchId: string | null; goPlan: () => void };
const ICON: Record<Category, 'bank' | 'hospital-building' | 'office-building'> = {
 Bank: 'bank', Clinic: 'hospital-building', Government: 'office-building',
};
const SERVICES: Record<Category, [string, number, React.ComponentProps<typeof Ionicons>['name']][]> = {
 Bank: [['Cash & deposits', 1, 'card-outline'], ['Account services', 1.5, 'document-text-outline'], ['Transfers',
0.75, 'swap-horizontal-outline']],
 Clinic: [['Reception', 0.5, 'person-outline'], ['Consultation', 1.5, 'medkit-outline'], ['Lab & tests', 1,
'flask-outline']],
 Government: [['Information desk', 0.5, 'information-circle-outline'], ['Applications', 1.5, 'document-text-outline'], ['Collection', 0.75, 'file-tray-outline']],
};
export default function BranchDetailsScreen({ goBack, branchId, goPlan }: Props) {
 // back end: branch from Google Places/SQLite, modelled queue, Google Routes walking time
 const vm = useBranchDetailsViewModel(branchId);
 const b = vm.branch;
 if (vm.loading) {
 return <View style={styles.content}><ActivityIndicator color={green} style={{ marginTop: 40 }} /></View>;
 }
 if (!b) {
 return (
 <View style={styles.content}>
 <View style={styles.detailHeader}><IconButton name="arrow-back" onPress={goBack} /></View>
 <Text style={styles.emptyCopy}>{vm.error ?? 'Branch not found.'}</Text>
 </View>
 );
 }
 const level = waitLevel(b.waitMin);
 const tag = level === 'Low' ? 'MOVING WELL' : level === 'Medium' ? 'MODERATE' : 'BUSY';
 const bars = vm.slots.slice(0, 7);
 return (
 <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
 <View style={styles.detailHeader}>
 <IconButton name="arrow-back" onPress={goBack} />
 <Text style={styles.detailEyebrow}>BRANCH DETAILS</Text>
 <IconButton name="share-social-outline" onPress={vm.share} />
 </View>
 {!!vm.error && <Text style={styles.emptyCopy}>{vm.error}</Text>}
 <View style={styles.detailHero}>
 <View style={styles.detailTop}>
 <View style={[styles.branchIcon, { backgroundColor: '#DCECE2' }]}>
 <MaterialCommunityIcons name={ICON[b.category]} size={25} color={green} />
 </View>
 <View style={styles.openBadge}>
 <View style={styles.smallDot} />
 <Text style={styles.openText}>{b.openNow ? 'OPEN NOW' : 'CLOSED'}</Text>
 </View>
 </View>
 <Text style={styles.detailTitle}>{b.name}</Text>
 <Text style={styles.detailAddress}>{b.address}</Text>
 <View style={styles.ratingRow}>
 <Ionicons name="star" size={14} color="#D9A84A" />
 <Text style={styles.rating}>{b.rating ?? '–'}</Text>
 <Text style={styles.ratingMuted}>· {b.category} · {b.distanceKm.toFixed(1)} km away</Text>
 </View>
 </View>
 <View style={styles.waitCard}>
 <View>
 <Text style={styles.waitCaption}>CURRENT WAIT</Text>
 <Text style={styles.waitBig}>{b.waitMin} <Text style={styles.waitUnit}>min</Text></Text>
 <Text style={styles.waitNote}>About {vm.people} people ahead of you</Text>
 </View>
 <View style={styles.waitGraphic}>
 <View style={styles.queueLine}>
 <View style={[styles.queueSegment, { width: `${Math.min(100, b.waitMin * 3)}%` }]} />
 </View>
 <Text style={styles.queueTag}>{tag}</Text>
 <Text style={styles.queueUpdated}>Estimated · updates every visit</Text>
 </View>
 </View>
 <View style={styles.sectionHead}>
 <Text style={styles.sectionTitle}>Visit outlook</Text>
 <Text style={styles.today}>TODAY</Text>
 </View>
 <View style={styles.outlook}>
 <View style={styles.outlookBest}>
 <Ionicons name="sparkles" size={16} color="#B47A31" />
 <Text style={styles.bestLabel}>BEST TIME TO VISIT</Text>
 <Text style={styles.bestTime}>{vm.best?.time ?? '–'}</Text>
 <Text style={styles.bestWait}>Expected wait · {vm.best?.wait ?? '–'} min</Text>
 </View>
 <View style={styles.miniChart}>
 <Text style={styles.chartLabel}>WAIT BY HOUR</Text>
 <View style={styles.bars}>
 {bars.map((slot) => (
 <View key={slot.time} style={styles.barCol}>
 <View style={[styles.bar, { height: slot.wait * 0.9, backgroundColor: slot.time ===
vm.best?.time ? green : '#C8D8CF' }]} />
 <Text style={styles.barTime}>{slot.time.split(':')[0]}</Text>
 </View>
 ))}
 </View>
 </View>
 </View>
 <View style={styles.sectionHead}>
 <Text style={styles.sectionTitle}>Services here</Text>
 <Text style={styles.link}>3 available</Text>
 </View>
 <View style={styles.services}>
 {SERVICES[b.category].map(([name, factor, icon], i, all) => (
 <View key={name} style={[styles.serviceRow, i === all.length - 1 && { borderBottomWidth: 0 }]}>
 <View style={styles.serviceBullet}><Ionicons name={icon} size={17} color={green} /></View>
 <Text style={styles.serviceName}>{name}</Text>
 <Text style={styles.serviceWait}>~{Math.max(2, Math.round(b.waitMin * factor))} min</Text>
 </View>
 ))}
 </View>
 <View style={styles.infoRow}>
 <View style={styles.infoIcon}><Ionicons name="time-outline" size={18} color={green} /></View>
 <View style={{ flex: 1 }}>
 <Text style={styles.infoTitle}>Opening hours</Text>
 <Text style={styles.infoSub}>{b.hours}</Text>
 </View>
 </View>
 {/* Inter-app communication: opens the Google Maps app with walking directions */}
 <TouchableOpacity style={styles.infoRow} onPress={vm.openDirections} accessibilityRole="button"
accessibilityLabel="Open directions in Google Maps">
 <View style={styles.infoIcon}><Ionicons name="navigate-outline" size={18} color={green} /></View>
 <View style={{ flex: 1 }}>
 <Text style={styles.infoTitle}>Getting there</Text>
 <Text style={styles.infoSub}>{b.distanceKm.toFixed(1)} km · about {vm.walkMin ?? '…'} min walk</Text>
 </View>
 <Ionicons name="chevron-forward" size={16} color="#96A39C" />
 </TouchableOpacity>
 <TouchableOpacity style={styles.planButton} onPress={goPlan}>
 <Ionicons name="calendar-outline" size={18} color="white" />
 <Text style={styles.planText}>Plan your visit</Text>
 </TouchableOpacity>
 </ScrollView>
 );
}