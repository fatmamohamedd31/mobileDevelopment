import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { Button, Card, Chip, Divider, ScreenHeader, WaitBadge } from './salmaUi';
import { fmtDate } from '../../../utils/format';
import type { Visit } from '../../../models/types';
import { formatPredictionError, predictionError, timeSaved, type VisitFilter } from '../../../utils/visitStats';
import { useVisitHistoryViewModel } from '../../../viewmodels/useVisitHistoryViewModel';

const FILTERS: VisitFilter[] = ['All', 'Clinic', 'Bank', 'Government'];
type Filter = VisitFilter;

const keyOf = (v: Visit) => v.id;
const Separator = () => <View className="h-3" />;

const VisitRow = memo(function VisitRow({ visit, onPress }: { visit: Visit; onPress: (v: Visit) => void }) {
  return (
     <Pressable onPress={() => onPress(visit)} className="active:opacity-80">
       <Card>
         <View className="flex-row items-start justify-between">
           <View className="flex-1 pr-3">
             <Text className="text-base font-bold text-[#25332B]" numberOfLines={1}>{visit.branch}</Text>
             <Text className="mt-0.5 text-sm text-[#87918A]">{visit.service}</Text>
           </View>
           <WaitBadge minutes={visit.actualWait} />
         </View>
         <View className="mt-3 flex-row items-center gap-1.5">
           <Ionicons name="calendar-outline" size={14} color={'#87918A'} />
           <Text className="text-xs text-[#87918A]">{fmtDate(visit.date)} · {visit.arrivedAt}</Text>
           <Text className="ml-auto text-xs font-semibold text-[#537653]">Details</Text>
           <Ionicons name="chevron-forward" size={14} color={'#537653'} />
         </View>
       </Card>
     </Pressable>
  );
});

const Filters = memo(function Filters({ value, onChange }: { value: Filter; onChange: (v: string) => void }) {
  return (
     <View className="flex-row flex-wrap gap-2 pb-4 pt-5">
       {FILTERS.map((f) => (
         <Chip key={f} label={f} active={f === value} onPress={onChange} />
       ))}
     </View>
  );
});

const DetailLine = ({ label, value }: { label: string; value: string }) => (



     <View className="flex-row justify-between py-3">
       <Text className="text-sm text-[#87918A]">{label}</Text>
       <Text className="text-sm font-semibold text-[#25332B]">{value}</Text>
     </View>
);

function VisitDetailSheet({ visit, onClose }: { visit: Visit | null; onClose: () => void }) {
  const diff = visit ? predictionError(visit) : 0;
  const saved = visit ? timeSaved(visit) : 0;

     return (
       <Modal visible={!!visit} transparent animationType="slide" onRequestClose={onClose}>
         <Pressable className="flex-1 bg-[#2E3932]/50" onPress={onClose} />
         {visit ? (
           <View className="rounded-t-3xl bg-[#F8F7F2] px-5 pb-8 pt-3">
              <View className="mb-4 h-1 w-10 self-center rounded-full bg-[#E5E4DC]" />
              <Text className="text-xl font-bold text-[#25332B]">{visit.branch}</Text>
              <Text className="mt-0.5 text-sm text-[#87918A]">{visit.address}</Text>

                <View className="mt-4 rounded-2xl border border-[#E5E4DC] bg-[#FFFDF8] px-4">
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
                  <DetailLine
                     label="Prediction error"
                     value={formatPredictionError(diff)}
                  />
                  <Divider />
                  <DetailLine label="Time saved vs. busy hours" value={`${saved} min`} />
                </View>

                <View className="mt-5">
                  <Button label="Close" variant="outline" onPress={onClose} />
                </View>
              </View>
            ) : null}
          </Modal>
     );
}

export default function VisitHistoryScreen() {
  // back end: completed check-ins are read from the visit log in SQLite; filter and detail logic in the ViewModel
  const vm = useVisitHistoryViewModel();

     const onFilter = useCallback((v: string) => vm.setFilter(v as Filter), [vm.setFilter]);
     const renderItem = useCallback(
        ({ item }: { item: Visit }) => <VisitRow visit={item} onPress={vm.open} />,
        [vm.open],
     );

  return (
     <View className="flex-1 bg-[#F8F7F2]">
       <ScreenHeader title="Visit history" subtitle={`${vm.total} visits logged`} />
       {vm.error && (
          <View className="mx-4 mt-4 rounded-2xl bg-[#F9EDE7] px-4 py-3">
            <Text className="text-xs text-[#A95F43]">{vm.error}</Text>
          </View>
       )}
       {vm.loading && <ActivityIndicator className="mt-4" />}
       <FlatList
          data={vm.visits}
          keyExtractor={keyOf}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={<Filters value={vm.filter} onChange={onFilter} />}
          ListEmptyComponent={<Text className="py-10 text-center text-[#87918A]">No visits in this category yet.</Text>}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          initialNumToRender={8}
          windowSize={7}
       />
       <VisitDetailSheet visit={vm.selected} onClose={vm.close} />
     </View>
  );
}
