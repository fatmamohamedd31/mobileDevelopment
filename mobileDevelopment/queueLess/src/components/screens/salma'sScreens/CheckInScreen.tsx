import { Ionicons } from '@expo/vector-icons';
import React, { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, Chip, ScreenHeader, Section, TONE, waitTone, type IconName } from './salmaUi';
import { mmss } from '../../../utils/format';
import type { NearbyBranch } from '../../../models/types';
import { MAX_CHECKIN_DISTANCE_M, WAIT_OPTIONS, waitMinutes } from '../../../utils/checkIn';
import { useCheckInViewModel } from '../../../viewmodels/useCheckInViewModel';

const MAX_DISTANCE_M = MAX_CHECKIN_DISTANCE_M; // FR6: check-in only when the user is near the branch (200 m)

/* Seconds since `startedAt`. Ticks once a second only while a check-in is running. */
function useElapsed(startedAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
}

/* ---------- branch picker row ---------- */
const BranchOption = memo(function BranchOption({




  branch,
  selected,
  locked,
  onPress,
}: {
  branch: NearbyBranch;
  selected: boolean;
  locked: boolean;
  onPress: (id: string) => void;
}) {
  const near = branch.distance <= MAX_DISTANCE_M;
  const tone = { bg: near ? '#E9F3EC' : '#F9EDE7', text: near ? '#537653' : '#A95F43' };
  return (
     <Pressable
       disabled={locked}
       onPress={() => onPress(branch.id)}
       style={{
         flexDirection: 'row',
         alignItems: 'center',
         borderRadius: 16,
         borderWidth: 1,
         borderColor: selected ? '#537653' : '#E5E4DC',
         backgroundColor: selected ? '#E9F3EC' : '#FFFDF8',
         padding: 16,
         opacity: locked && !selected ? 0.4 : 1,
       }}
     >
       <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? '#537653' : '#87918A'}
       />
       <View style={{ marginLeft: 12, flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#25332B' }}>{branch.name}</Text>
          <Text style={{ fontSize: 12, color: '#87918A' }}>{branch.category}</Text>
       </View>
       <View
         style={{
           borderRadius: 999,
           paddingHorizontal: 12,
           paddingVertical: 4,
           backgroundColor: tone.bg,
         }}
       >
          <Text style={{ fontSize: 12, fontWeight: '700', color: tone.text }}>
            {branch.distance} m · {near ? 'in range' : 'too far'}
          </Text>
       </View>
     </Pressable>
  );
});

/* ---------- queue-length stepper ---------- */
const RoundButton = ({ icon, onPress }: { icon: IconName; onPress: () => void }) => (
   <Pressable
     onPress={onPress}
     style={{
       height: 44,
       width: 44,
       alignItems: 'center',
       justifyContent: 'center',
       borderRadius: 999,
       backgroundColor: '#537653',
     }}
   >
     <Ionicons name={icon} size={22} color="#FFFFFF" />
   </Pressable>
);

const Stepper = memo(function Stepper({ value, onChange }: { value: number; onChange: (delta: number) => void }) {
  return (
     <View className="flex-row items-center justify-center gap-8">
       <RoundButton icon="remove" onPress={() => onChange(-1)} />
       <View className="items-center">
         <Text className="text-4xl font-bold text-[#25332B]">{value}</Text>
         <Text className="text-xs text-[#87918A]">people ahead</Text>
       </View>
       <RoundButton icon="add" onPress={() => onChange(1)} />
     </View>
  );
});

/* ---------- screen ---------- */
export default function CheckInScreen() {
  // back end: GPS distance check (200 m), check-in and reports stored in SQLite, visit logged on finish
  const vm = useCheckInViewModel();
  const { branch, phase, queue, waitEst, share, sent } = vm;
  const elapsed = useElapsed(phase === 'waiting' ? vm.startedAt : null);
  const waitedMin = waitMinutes(vm.finalSeconds);

  return (
    <View className="flex-1 bg-[#F8F7F2]">
      <ScreenHeader title="Check in" subtitle="Help others by sharing the queue as it is right now" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        {vm.loading && <ActivityIndicator className="mt-4" />}
        {vm.notice && (
           <View className="mt-4 rounded-2xl bg-[#F9EDE7] px-4 py-3">
             <Text className="text-xs text-[#A95F43]">{vm.notice}</Text>
           </View>
        )}

        <Section title="Where are you?">
          <View className="gap-2">
            {vm.branches.map((b) => (
              <BranchOption
                key={b.id}
                branch={b}
                selected={b.id === vm.branchId}
                locked={phase !== 'idle'}



                  onPress={vm.selectBranch}
               />
            ))}
            {!vm.loading && vm.branches.length === 0 && (
               <Text className="px-1 text-sm text-[#87918A]">No branches found nearby.</Text>
            )}
          </View>
        </Section>

        {phase === 'idle' && branch && (
           <View className="mt-5 gap-2">
             <Button
                label={vm.busy ? 'Checking your location…' : `Check in at ${branch.name}`}
                icon="location"
                onPress={vm.checkIn}
                disabled={!vm.inRange || vm.busy}
             />
             {!vm.inRange && (
                <Text className="px-1 text-center text-xs text-[#A95F43]">
                  You must be within {MAX_DISTANCE_M} m of the branch to check in.
                </Text>
             )}
           </View>
        )}

        {phase === 'waiting' && (
          <>
            <Card className="mt-5 items-center bg-[#2E3932]">
              <Text className="text-xs font-bold uppercase tracking-widest text-[#D9EEE3]">Waiting for</Text>
              <Text className="mt-1 text-5xl font-bold text-white">{mmss(elapsed)}</Text>
              <Text className="mt-1 text-xs text-[#D9EEE3]">at {branch?.name}</Text>
            </Card>

            <Section title="Report the queue">
               <Card className="gap-5">
                 <Stepper value={queue} onChange={vm.changeQueue} />
                 {vm.errors.queue && <Text className="text-xs text-[#A95F43]">{vm.errors.queue}</Text>}
                 <View>
                    <Text className="mb-2 text-sm font-semibold text-[#25332B]">Estimated wait (minutes)</Text>
                    <View className="flex-row flex-wrap gap-2">
                       {WAIT_OPTIONS.map((m) => (
                         <Chip key={m} label={`${m}m`} active={m === waitEst} onPress={vm.pickWait} />
                       ))}
                    </View>
                    {vm.errors.waitEst && <Text className="mt-2 text-xs text-[#A95F43]">{vm.errors.waitEst}</Text>}
                 </View>
                 <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-4">
                       <Text className="text-sm font-semibold text-[#25332B]">Share live with others</Text>
                       <Text className="text-xs text-[#87918A]">Your report appears anonymously for this branch.</Text>
                    </View>
                    <Switch
                       value={share}
                       onValueChange={vm.setShare}
                       trackColor={{ false: '#E5E4DC', true: '#537653' }}
                       thumbColor="#FFFFFF"
                    />
                 </View>
                 <Button
                    label={sent ? (share ? 'Report shared ✓' : 'Report saved ✓') : 'Submit report'}
                    icon={sent ? 'checkmark-circle' : 'send'}
                    onPress={vm.submitReport}
                    disabled={sent}
                 />
               </Card>
            </Section>

             <View className="mt-4">
               <Button label={vm.busy ? 'Saving…' : "I've been served"} variant="outline" icon="flag" onPress={vm.finish} disabled={vm.busy} />
             </View>
           </>
        )}

        {phase === 'done' && (
          <Card className="mt-5 items-center gap-2">
            <Ionicons name="checkmark-circle" size={48} color={'#537653'} />
            <Text className="text-lg font-bold text-[#25332B]">Visit logged</Text>
            <Text className="text-center text-sm text-[#87918A]">
              You waited {waitedMin} min at {branch?.name}. It now appears in your
              history and helps improve predictions.
            </Text>
            <View className="mt-3 self-stretch">
              <Button label="Start a new check-in" variant="outline" onPress={vm.reset} />



                    </View>
                  </Card>
             )}

             <Section title="Live from others">
               <Card className="gap-3">
                 {vm.reports.length === 0 ? (
                    <Text className="text-sm text-[#87918A]">No live reports yet. Be the first to share.</Text>
                 ) : (
                    vm.reports.map((r) => {
                       const t = TONE[waitTone(r.minutes)];
                       return (
                          <View key={r.id} className="flex-row items-center">
                            <View className={`h-10 w-10 items-center justify-center rounded-full ${t.bg}`}>
                              <Ionicons name="people" size={18} color={t.icon} />
                            </View>
                            <View className="ml-3 flex-1">
                              <Text className="text-sm font-semibold text-[#25332B]">
                                {r.queue} ahead · ~{r.minutes} min
                              </Text>
                              <Text className="text-xs text-[#87918A]">{r.ago}</Text>
                            </View>
                          </View>
                       );
                    })
                 )}
               </Card>
             </Section>
           </ScrollView>
         </View>
    );
}
