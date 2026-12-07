/* Visit History screen (my feature).
   Shows every completed check-in as a list, with category filters and a detail sheet.
   The data comes from useVisitHistoryViewModel (SQLite table visit_log). */
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, Divider, ScreenHeader, WaitBadge, colors } from './salmaUi';
import { fmtDate } from '../../../utils/format';
import type { Visit } from '../../../models/types';
import { formatPredictionError, predictionError, timeSaved, type VisitFilter } from '../../../utils/visitStats';
import { useVisitHistoryViewModel } from '../../../viewmodels/useVisitHistoryViewModel';
import { tapFeedback } from '../../../services/hapticsService';

const FILTERS: VisitFilter[] = ['All', 'Clinic', 'Bank', 'Government'];
type Filter = VisitFilter;
const { ink, muted, green } = colors;

const keyOf = (v: Visit) => v.id; // FlatList needs a unique key for each row
const Separator = () => <View style={{ height: 10 }} />;

// memo: a row is only redrawn when its visit changes, which keeps scrolling smooth.
const VisitRow = memo(function VisitRow({ visit, onPress }: { visit: Visit; onPress: (v: Visit) => void }) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress(visit);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${visit.branch}, ${visit.service}, waited ${visit.actualWait} minutes`}
      accessibilityHint="Opens the visit details"
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Card>
        <View style={s.rowTop}>
          <View style={s.rowMain}>
            <Text style={s.branch} numberOfLines={1}>{visit.branch}</Text>
            <Text style={s.service}>{visit.service}</Text>
          </View>
          <WaitBadge minutes={visit.actualWait} />
        </View>
        <View style={s.rowBottom}>
          <Ionicons name="calendar-outline" size={14} color={muted} />
          <Text style={s.meta}>{fmtDate(visit.date)} · {visit.arrivedAt}</Text>
          <Text style={s.details}>Details</Text>
          <Ionicons name="chevron-forward" size={14} color={green} />
        </View>
      </Card>
    </Pressable>
  );
});

// The row of category chips (All, Clinic, Bank, Government).
const Filters = memo(function Filters({ value, onChange }: { value: Filter; onChange: (v: string) => void }) {
  return (
    <View style={s.filters}>
      {FILTERS.map((f) => (
        <Chip key={f} label={f} active={f === value} onPress={onChange} />
      ))}
    </View>
  );
});

const DetailLine = ({ label, value }: { label: string; value: string }) => (
  <View style={s.line}>
    <Text style={s.lineLabel}>{label}</Text>
    <Text style={s.lineValue}>{value}</Text>
  </View>
);

// Bottom sheet with the full details of one visit. It is hidden while "visit" is null.
function VisitDetailSheet({ visit, onClose }: { visit: Visit | null; onClose: () => void }) {
  const diff = visit ? predictionError(visit) : 0;
  const saved = visit ? timeSaved(visit) : 0;

  return (
    <Modal visible={!!visit} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close details" accessibilityRole="button" />
      {visit ? (
        <View style={s.sheet}>
          <View style={s.handle} />
          <Text style={s.sheetTitle}>{visit.branch}</Text>
          <Text style={s.service}>{visit.address}</Text>

          <View style={s.detailBox}>
            <DetailLine label="Service" value={visit.service} />
            <Divider />
            <DetailLine label="Date" value={fmtDate(visit.date)} />
            <Divider />
            <DetailLine label="Arrived → served" value={`${visit.arrivedAt} → ${visit.servedAt}`} />
            <Divider />
            <DetailLine label="Actual wait" value={`${visit.actualWait} min`} />
            <Divider />
            <DetailLine label="Predicted wait" value={`${visit.predictedWait} min`} />
            <Divider />
            <DetailLine label="Prediction error" value={formatPredictionError(diff)} />
            <Divider />
            <DetailLine label="Time saved vs. busy hours" value={`${saved} min`} />
          </View>

          <View style={{ marginTop: 18 }}>
            <Button label="Close" variant="outline" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

export default function VisitHistoryScreen() {
  // The ViewModel reads the visit log from SQLite and handles the filter and the selected visit.
  const vm = useVisitHistoryViewModel();

  // useCallback keeps the same function between redraws, so the memo rows below do not redraw for nothing.
  const onFilter = useCallback((v: string) => vm.setFilter(v as Filter), [vm.setFilter]);
  const renderItem = useCallback(
    ({ item }: { item: Visit }) => <VisitRow visit={item} onPress={vm.open} />,
    [vm.open],
  );

  return (
    <View style={s.page}>
      <ScreenHeader title="Visit history" subtitle={`${vm.total} visits logged`} />
      {vm.error && (
        <View style={s.errorBox}>
          <Text style={s.errorText}>{vm.error}</Text>
        </View>
      )}
      {vm.loading && <ActivityIndicator style={{ marginTop: 16 }} color={green} />}
      {/* FlatList only draws the rows that are on screen, so a long history stays fast */}
      <FlatList
        data={vm.visits}
        keyExtractor={keyOf}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={<Filters value={vm.filter} onChange={onFilter} />}
        ListEmptyComponent={<Text style={s.empty}>No visits in this category yet.</Text>}
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 28 }}
        initialNumToRender={8}
        windowSize={7}
      />
      <VisitDetailSheet visit={vm.selected} onClose={vm.close} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  rowMain: { flex: 1, paddingRight: 12 },
  branch: { color: ink, fontSize: 13, fontWeight: '700' },
  service: { color: muted, fontSize: 11, marginTop: 3 },
  rowBottom: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: muted, fontSize: 10 },
  details: { marginLeft: 'auto', color: green, fontSize: 11, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 14, paddingBottom: 16 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
  lineLabel: { color: muted, fontSize: 12 },
  lineValue: { color: ink, fontSize: 12, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(23,45,42,0.5)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.page, paddingHorizontal: 22, paddingBottom: 30, paddingTop: 12 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#DCE3DD', marginBottom: 16 },
  sheetTitle: { color: ink, fontSize: 21, fontWeight: '700', letterSpacing: -0.5 },
  detailBox: { marginTop: 14, backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  errorBox: { marginHorizontal: 22, marginTop: 10, borderRadius: 14, backgroundColor: colors.errorBg, paddingHorizontal: 14, paddingVertical: 10 },
  errorText: { color: colors.errorText, fontSize: 11 },
  empty: { paddingVertical: 40, textAlign: 'center', color: muted, fontSize: 12 },
});
