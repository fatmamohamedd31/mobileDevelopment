import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { green, ink } from '../../../ui';
import { useBranchComparisonViewModel } from '../../../viewmodels/useBranchComparisonViewModel';
type Props = { goBack: () => void; openQueue: (id: string) => void };
const TINTS = [
 { tint: '#EAF3EC', color: green },
 { tint: '#F1F0E9', color: '#9A7A43' },
 { tint: '#E9EDF6', color: '#607EAE' },
];
export default function BranchComparisonScreen({ goBack, openQueue }: Props) {
 // back end: nearby banks from Google Places (GPS-based), sorting and recommendation logic
 const vm = useBranchComparisonViewModel();
 return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
 <View style={s.top}>
 <TouchableOpacity style={s.back} onPress={goBack}><Ionicons name="arrow-back" size={20} color={ink}
/></TouchableOpacity>
 <Text style={s.kicker}>BRANCH COMPARISON</Text>
 <TouchableOpacity style={s.back}><Ionicons name="map-outline" size={19} color={ink} /></TouchableOpacity>
 </View>
 <Text style={s.title}>Choose the{ '\n' }better queue.</Text><Text style={s.subtitle}>Nearby bank branches
compared at a glance.</Text>
 <View style={s.location}><Ionicons name="location" size={15} color={green} /><Text
style={s.locationText}>Around Zamalek, Cairo</Text><Ionicons name="chevron-down" size={14} color="#85928B"
/></View>
 <View style={s.recommend}><View style={s.recommendIcon}><Ionicons name="sparkles" size={17} color="#A2773E"
/></View><View style={{ flex: 1 }}><Text style={s.recommendOver}>OUR PICK FOR YOU</Text><Text
style={s.recommendTitle}>{vm.pick ? `${vm.pick.name} is quickest nearby` : 'Finding the quickest branch…'}</Text><Text style={s.recommendCopy}>{vm.savedMin > 0
 ? 'Save about ' + vm.savedMin + ' minutes compared with the next branch.'
 : 'Waits are similar across nearby branches.'}</Text></View></View>
 {vm.pick && vm.sorted.length > 1 && <View style={s.saveRow}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Save this comparison" style={s.saveButton} onPress={vm.saveComparison}><Ionicons name="bookmark-outline" size={15} color={green} /><Text style={s.saveText}>Save this comparison</Text></TouchableOpacity><Text style={s.saveInfo}>{vm.saveMessage ?? (vm.savedCount > 0 ? vm.savedCount + ' saved so far' : '')}</Text></View>}
 <View style={s.tableHeader}><Text style={s.tableTitle}>{vm.sorted.length} branches
nearby</Text><TouchableOpacity style={s.sort} onPress={vm.toggleSort}><Text style={s.sortText}>{vm.sortByWait ?
'Shortest wait' : 'Nearest'}</Text><Ionicons name="swap-vertical" size={13} color={green}
/></TouchableOpacity></View>
 {!!vm.error && <Text style={s.footnote}>{vm.error}</Text>}
 {vm.loading && <ActivityIndicator color={green} style={{ marginVertical: 16 }} />}
 {vm.sorted.map((b, i) => { const rec = b.id === vm.pick?.id; const t = TINTS[i % TINTS.length]; return (
<TouchableOpacity key={b.id} style={[s.card, rec && s.cardRecommended]} onPress={() => openQueue(b.id)}
activeOpacity={0.8}>
 {rec && <View style={s.recommendedTag}><Ionicons name="checkmark-circle" size={13} color={green} /><Text
style={s.recommendedText}>RECOMMENDED</Text></View>}
 <View style={s.cardHead}><View style={[s.bankIcon, { backgroundColor: t.tint }]}><MaterialCommunityIcons
name="bank" size={21} color={t.color} /></View><View style={{ flex: 1 }}><Text
style={s.branchName}>{b.name}</Text><Text style={s.branchType}>{b.category} ·
{b.address.split(',')[0]}</Text></View><Ionicons name="chevron-forward" size={17} color="#9AA49F" /></View>
 <View style={s.metrics}><View style={s.metric}><Text style={[s.metricValue, rec && { color:
green }]}>{b.waitMin}<Text style={s.metricUnit}> min</Text></Text><Text
style={s.metricLabel}>WAIT</Text></View><View style={s.metricDivider} /><View style={s.metric}><Text
style={s.metricValue}>{b.distanceKm.toFixed(1)} km</Text><Text style={s.metricLabel}>DISTANCE</Text></View><View
style={s.metricDivider} /><View style={s.metric}><Text style={s.hours}>{b.hours}</Text><Text
style={s.metricLabel}>TODAY</Text></View></View>
 {rec && <View style={s.openLine}><View style={s.dot} /><Text style={s.openNow}>{b.openNow ? 'Open now' :
'Closed'}</Text><Text style={s.openDetail}>· Shortest wait nearby</Text></View>}
 </TouchableOpacity>); })}
 <Text style={s.footnote}>Branches come from Google Places; wait times are modelled estimates.</Text>
 </ScrollView>;
}
const s = StyleSheet.create({
 saveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -9, marginBottom: 16 }, saveButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EAF3EC', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 }, saveText: { color: green, fontSize: 10, fontWeight: '700' }, saveInfo: { color: '#78867F', fontSize: 9 },
 page: { flex: 1, backgroundColor: '#F6F7F2' }, content: { padding: 22, paddingBottom: 32 }, top:
{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 19 }, back: { width:
42, height: 42, borderRadius: 15, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center',
borderWidth: 1, borderColor: '#E9EDE6' }, kicker: { color: '#819089', fontSize: 10, letterSpacing: 1.4,
fontWeight: '700' }, title: { color: ink, fontSize: 30, lineHeight: 32, fontWeight: '700', letterSpacing: -1 }, 
subtitle: { color: '#78867F', fontSize: 12, marginTop: 7, marginBottom: 15 }, location: { flexDirection: 'row',
alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#FFF', borderWidth: 1, borderColor:
'#E9EDE6', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8, marginBottom: 16 }, locationText: { color:
'#586A61', fontSize: 10, fontWeight: '600' }, recommend: { flexDirection: 'row', gap: 10, backgroundColor:
'#F7F1E6', borderRadius: 16, padding: 13, marginBottom: 21 }, recommendIcon: { width: 34, height: 34,
borderRadius: 11, backgroundColor: '#F1E5CC', alignItems: 'center', justifyContent: 'center' }, recommendOver:
{ color: '#A17B3D', fontSize: 8, letterSpacing: 1, fontWeight: '700' }, recommendTitle: { color: '#5C4A2F',
fontSize: 11, fontWeight: '700', marginTop: 4 }, recommendCopy: { color: '#8A795B', fontSize: 9, marginTop: 3 },
tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
tableTitle: { color: ink, fontSize: 15, fontWeight: '700' }, sort: { flexDirection: 'row', alignItems: 'center',
gap: 4 }, sortText: { color: green, fontSize: 10, fontWeight: '600' }, card: { backgroundColor: '#FFF',
borderWidth: 1, borderColor: '#E8ECE5', borderRadius: 17, padding: 13, marginBottom: 10 }, cardRecommended:
{ borderColor: '#AFCFBA', borderWidth: 1.5 }, recommendedTag: { flexDirection: 'row', alignItems: 'center', gap:
4, alignSelf: 'flex-start', backgroundColor: '#EAF3EC', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 5,
marginBottom: 9 }, recommendedText: { color: green, fontSize: 8, fontWeight: '700', letterSpacing: 0.6 },
cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, bankIcon: { width: 41, height: 41,
borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, branchName: { color: ink, fontSize: 12,
fontWeight: '700' }, branchType: { color: '#8B9690', fontSize: 9, marginTop: 4 }, metrics: { flexDirection: 'row',
alignItems: 'center', marginTop: 14, paddingVertical: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor:
'#F0F2ED' }, metric: { flex: 1, alignItems: 'center' }, metricValue: { color: ink, fontSize: 14, fontWeight:
'700' }, metricUnit: { fontSize: 9, fontWeight: '600' }, metricLabel: { color: '#96A19B', fontSize: 8,
letterSpacing: 0.8, marginTop: 4, fontWeight: '700' }, metricDivider: { width: 1, height: 28, backgroundColor:
'#E9EDE6' }, hours: { color: '#43574D', fontSize: 9, fontWeight: '600' }, openLine: { flexDirection: 'row',
alignItems: 'center', gap: 5, marginTop: 9 }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor:
green }, openNow: { color: green, fontSize: 9, fontWeight: '700' }, openDetail: { color: '#89958E', fontSize: 9 },
footnote: { color: '#9AA49F', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 5 },
});