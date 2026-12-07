/* Check In screen (my feature).
   Flow: pick a branch -> check in (only within 200 m) -> wait (timer, videos, report the queue) -> "I've been served".
   The screen only draws things. All the logic lives in useCheckInViewModel (MVVM). */
import { Ionicons } from '@expo/vector-icons';
import React, { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Card, Chip, ScreenHeader, Section, TONE, colors, waitTone, type IconName } from './salmaUi';
import { mmss } from '../../../utils/format';
import type { NearbyBranch } from '../../../models/types';
import { MAX_CHECKIN_DISTANCE_M, WAIT_OPTIONS, waitMinutes } from '../../../utils/checkIn';
import { useCheckInViewModel, type Videos } from '../../../viewmodels/useCheckInViewModel';
import { successFeedback, tapFeedback, warningFeedback } from '../../../services/hapticsService';
import BranchMap from './BranchMap';
import { formatDistance, type LatLng } from '../../../utils/maps';

const MAX_DISTANCE_M = MAX_CHECKIN_DISTANCE_M; // FR6: check-in only when the user is near the branch (200 m)
const { ink, muted, green, pale, errorBg, errorText } = colors;

/* Custom hook: counts the seconds since `startedAt`. It ticks once a second only while a check-in is running. */
function useElapsed(startedAt: number | null) {
  // useState keeps "now" in memory. Every time I call setNow, React draws the screen again with the new time.
  const [now, setNow] = useState(() => Date.now());

  // useEffect runs code after the screen is drawn. It runs again only when startedAt changes (the [startedAt] list).
  useEffect(() => {
    if (startedAt === null) return; // no check-in running, so no timer needed
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id); // cleanup: stop the timer when the check-in ends or the screen closes
  }, [startedAt]);

  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
}

/* ---------- branch picker row ---------- */
// memo: the row is only redrawn when its own props change, so tapping one branch does not redraw all of them.
const BranchOption = memo(function BranchOption({
  branch,
  selected,
  locked,
  onPress,
}: {
  branch: NearbyBranch;
  selected: boolean;
  locked: boolean; // true after check-in, so the user cannot change branch while waiting
  onPress: (id: string) => void;
}) {
  const near = branch.distance <= MAX_DISTANCE_M;
  const tone = { bg: near ? pale : errorBg, text: near ? green : errorText };
  return (
    <Pressable
      disabled={locked}
      onPress={() => {
        tapFeedback();
        onPress(branch.id);
      }}
      accessibilityRole="radio"
      accessibilityLabel={`${branch.name}, ${branch.category}, ${branch.distance} metres, ${near ? 'in range' : 'too far'}`}
      accessibilityState={{ selected, disabled: locked }}
      style={[
        s.option,
        { borderColor: selected ? green : colors.line, backgroundColor: selected ? pale : '#FFFFFF', opacity: locked && !selected ? 0.4 : 1 },
      ]}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? green : muted} />
      <View style={{ marginLeft: 12, flex: 1 }}>
        <Text style={s.optionName} numberOfLines={1}>{branch.name}</Text>
        <Text style={s.optionMeta}>{branch.category}</Text>
      </View>
      <View style={[s.pill, { backgroundColor: tone.bg }]}>
        <Text style={[s.pillText, { color: tone.text }]}>
          {branch.distance} m · {near ? 'in range' : 'too far'}
        </Text>
      </View>
    </Pressable>
  );
});

/* ---------- queue-length stepper ---------- */
const RoundButton = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
  <Pressable
    onPress={() => {
      tapFeedback();
      onPress();
    }}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={s.round}
  >
    <Ionicons name={icon} size={22} color="#FFFFFF" />
  </Pressable>
);

// The - and + buttons that change "how many people are ahead of me".
const Stepper = memo(function Stepper({ value, onChange }: { value: number; onChange: (delta: number) => void }) {
  return (
    <View style={s.stepper}>
      <RoundButton icon="remove" label="One person less" onPress={() => onChange(-1)} />
      <View style={{ alignItems: 'center' }}>
        <Text style={s.stepValue}>{value}</Text>
        <Text style={s.small}>people ahead</Text>
      </View>
      <RoundButton icon="add" label="One person more" onPress={() => onChange(1)} />
    </View>
  );
});

/* ---------- YouTube videos to watch while waiting (YouTube Data API v3) ---------- */
const WaitingVideos = memo(function WaitingVideos({
  videos,
  onPlay,
  onRetry,
}: {
  videos: Videos;
  onPlay: (id: string) => void;
  onRetry: () => void;
}) {
  // One card, four possible states: loading, error, no results, or the list of videos.
  return (
    <Section title="While you wait">
      <Card style={{ gap: 12 }}>
        {videos.status === 'loading' || videos.status === 'idle' ? (
          <ActivityIndicator color={green} />
        ) : videos.status === 'error' ? (
          <View style={{ gap: 8 }}>
            <Text style={[s.small, { color: errorText }]}>{videos.error ?? 'Videos are not available.'}</Text>
            <Button label="Try again" variant="outline" icon="refresh" onPress={onRetry} />
          </View>
        ) : videos.items.length === 0 ? (
          <Text style={s.small}>No videos found right now.</Text>
        ) : (
          videos.items.map((v) => (
            <Pressable
              key={v.id} // key helps React know which row is which when the list changes
              onPress={() => onPlay(v.id)}
              accessibilityRole="link"
              accessibilityLabel={`${v.title}, by ${v.channel}`}
              accessibilityHint="Opens the video in YouTube"
              style={({ pressed }) => [s.videoRow, pressed && { opacity: 0.6 }]}
            >
              {v.thumbnail ? (
                <Image source={{ uri: v.thumbnail }} accessible={false} style={s.thumb} resizeMode="cover" />
              ) : (
                <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: pale }]}>
                  <Ionicons name="play" size={20} color={green} />
                </View>
              )}
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={s.label} numberOfLines={2}>{v.title}</Text>
                <Text style={s.small} numberOfLines={1}>{v.channel}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color={muted} />
            </Pressable>
          ))
        )}
      </Card>
    </Section>
  );
});

/* ---------- map of the selected branch (Google Maps + Google Routes walking time) ---------- */
const MapCard = memo(function MapCard({
  name,
  branch,
  user,
  walkMinutes,
  walkMeters,
  distance,
  onOpen,
}: {
  name: string;
  branch: LatLng;
  user: LatLng | null; // null when the phone location is not known
  walkMinutes: number | null;
  walkMeters: number | null; // length of the real walking route (can be much longer than the straight line)
  distance: number; // straight-line distance in metres
  onOpen: () => void;
}) {
  return (
    <View style={{ marginTop: 18, gap: 10 }}>
      <View style={s.mapBox}>
        <BranchMap branch={branch} user={user} name={name} />
      </View>
      {walkMinutes ? (
        <View
          accessible
          accessibilityLabel={`About ${walkMinutes} minutes on foot. ${walkMeters ? `${formatDistance(walkMeters)} by the walking route. ` : ''}${formatDistance(distance)} in a straight line.`}
          style={s.walkBox}
        >
          <View style={s.walkRow}>
            <Ionicons name="walk-outline" size={18} color={green} />
            <Text style={s.label}>
              About {walkMinutes} min on foot{walkMeters ? ` · ${formatDistance(walkMeters)} route` : ''}
            </Text>
          </View>
          <Text style={s.small}>{formatDistance(distance)} in a straight line</Text>
        </View>
      ) : null}
      <Button label="Open in Google Maps" variant="outline" icon="navigate-outline" onPress={onOpen} />
    </View>
  );
});

/* ---------- screen ---------- */
export default function CheckInScreen() {
  // The ViewModel gives the screen everything it needs: GPS distance check (200 m), SQLite storage, videos, map.
  const vm = useCheckInViewModel();
  const { branch, phase, queue, waitEst, share, sent } = vm;
  const elapsed = useElapsed(phase === 'waiting' ? vm.startedAt : null);
  const waitedMin = waitMinutes(vm.finalSeconds);

  // Haptics: each effect runs when its value changes, so the phone buzzes once at the right moment.
  useEffect(() => {
    if (phase === 'waiting' || phase === 'done') successFeedback(); // checked in, or visit saved
  }, [phase]);
  useEffect(() => {
    if (sent) successFeedback(); // the queue report was submitted
  }, [sent]);
  useEffect(() => {
    if (vm.notice) warningFeedback(); // a warning or error message appeared
  }, [vm.notice]);

  return (
    <View style={s.page}>
      <ScreenHeader title="Check in" subtitle="Help others by sharing the queue as it is right now" />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {vm.loading && <ActivityIndicator style={{ marginTop: 16 }} color={green} />}
        {vm.notice && (
          <View style={s.errorBox}>
            <Text style={s.errorText}>{vm.notice}</Text>
          </View>
        )}

        <Section title="Where are you?">
          <View style={{ gap: 8 }}>
            {vm.branches.map((b) => (
              <BranchOption
                key={b.id}
                branch={b}
                selected={b.id === vm.branchId}
                locked={phase !== 'idle'}
                onPress={vm.selectBranch}
              />
            ))}
            {!vm.loading && vm.branches.length === 0 && <Text style={s.small}>No branches found nearby.</Text>}
          </View>
        </Section>

        {/* The map only appears once a branch is selected */}
        {vm.target && branch && (
          <MapCard
            name={branch.name}
            branch={vm.target}
            user={vm.user}
            walkMinutes={vm.walkMinutes}
            walkMeters={vm.walkMeters}
            distance={branch.distance}
            onOpen={vm.openMaps}
          />
        )}

        {/* Heart button: save this branch in "Favourite branches" on the Profile screen */}
        {branch && (
          <View style={{ marginTop: 14 }}>
            <Button
              label={vm.isFavourite ? 'Saved in favourites (tap to remove)' : 'Save to favourites'}
              icon={vm.isFavourite ? 'heart' : 'heart-outline'}
              variant="outline"
              onPress={() => {
                if (!vm.isFavourite) successFeedback(); // a short "done" vibration when a favourite is added
                vm.toggleFavourite();
              }}
            />
          </View>
        )}

        {/* Phase 1: not checked in yet */}
        {phase === 'idle' && branch && (
          <View style={{ marginTop: 18, gap: 8 }}>
            <Button
              label={vm.busy ? 'Checking your location…' : `Check in at ${branch.name}`}
              icon="location"
              onPress={vm.checkIn}
              disabled={!vm.inRange || vm.busy}
            />
            {!vm.inRange && (
              <Text style={[s.small, { textAlign: 'center', color: errorText }]}>
                You must be within {MAX_DISTANCE_M} m of the branch to check in.
              </Text>
            )}
          </View>
        )}

        {/* Phase 2: waiting in the queue */}
        {phase === 'waiting' && (
          <>
            <Card style={s.timerCard}>
              <Text style={s.timerLabel}>WAITING FOR</Text>
              <Text style={s.timer}>{mmss(elapsed)}</Text>
              <Text style={s.timerLabel}>at {branch?.name}</Text>
            </Card>

            <WaitingVideos videos={vm.videos} onPlay={vm.playVideo} onRetry={vm.retryVideos} />

            <Section title="Report the queue">
              <Card style={{ gap: 18 }}>
                <Stepper value={queue} onChange={vm.changeQueue} />
                {vm.errors.queue && <Text style={[s.small, { color: errorText }]}>{vm.errors.queue}</Text>}
                <View>
                  <Text style={s.label}>Estimated wait (minutes)</Text>
                  <View style={s.wrap}>
                    {WAIT_OPTIONS.map((m) => (
                      <Chip key={m} label={`${m}m`} active={m === waitEst} onPress={vm.pickWait} />
                    ))}
                  </View>
                  {vm.errors.waitEst && <Text style={[s.small, { color: errorText, marginTop: 8 }]}>{vm.errors.waitEst}</Text>}
                </View>
                <View style={s.shareRow}>
                  <View style={{ flex: 1, paddingRight: 14 }}>
                    <Text style={s.label}>Share live with others</Text>
                    <Text style={s.small}>Your report appears anonymously for this branch.</Text>
                  </View>
                  <Switch
                    value={share}
                    onValueChange={(on) => {
                      tapFeedback();
                      vm.setShare(on);
                    }}
                    accessibilityLabel="Share live with others"
                    trackColor={{ false: '#E5E4DC', true: green }}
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

            <View style={{ marginTop: 14 }}>
              <Button label={vm.busy ? 'Saving…' : "I've been served"} variant="outline" icon="flag" onPress={vm.finish} disabled={vm.busy} />
            </View>
          </>
        )}

        {/* Phase 3: finished, the visit is now saved in the history */}
        {phase === 'done' && (
          <Card style={{ marginTop: 18, alignItems: 'center', gap: 8 }}>
            <Ionicons name="checkmark-circle" size={48} color={green} />
            <Text style={s.doneTitle}>Visit logged</Text>
            <Text style={[s.small, { textAlign: 'center' }]}>
              You waited {waitedMin} min at {branch?.name}. It now appears in your history and helps improve predictions.
            </Text>
            <View style={{ marginTop: 10, alignSelf: 'stretch' }}>
              <Button label="Start a new check-in" variant="outline" onPress={vm.reset} />
            </View>
          </Card>
        )}

        <Section title="Live from others">
          <Card style={{ gap: 12 }}>
            {vm.reports.length === 0 ? (
              <Text style={s.small}>No live reports yet. Be the first to share.</Text>
            ) : (
              vm.reports.map((r) => {
                const t = TONE[waitTone(r.minutes)];
                return (
                  <View key={r.id} style={s.reportRow}>
                    <View style={[s.reportIcon, { backgroundColor: t.bg }]}>
                      <Ionicons name="people" size={18} color={t.icon} />
                    </View>
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text style={s.label}>
                        {r.queue} ahead · ~{r.minutes} min
                      </Text>
                      <Text style={s.small}>{r.ago}</Text>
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

// StyleSheet.create keeps all styles in one place (the same way the team writes theirs).
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: 22, paddingBottom: 28 },
  errorBox: { marginTop: 10, borderRadius: 14, backgroundColor: errorBg, paddingHorizontal: 14, paddingVertical: 10 },
  errorText: { color: errorText, fontSize: 11 },
  option: { flexDirection: 'row', alignItems: 'center', borderRadius: 17, borderWidth: 1, padding: 14 },
  optionName: { color: ink, fontSize: 13, fontWeight: '700', textAlign: 'left' }, // left-aligned so Arabic names do not jump to the right
  optionMeta: { color: muted, fontSize: 10, marginTop: 3, textAlign: 'left' },
  pill: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 5, marginLeft: 8 },
  pillText: { fontSize: 10, fontWeight: '700' },
  round: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: green },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 32 },
  stepValue: { color: ink, fontSize: 34, fontWeight: '700' },
  small: { color: muted, fontSize: 11 },
  label: { color: ink, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  shareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timerCard: { marginTop: 18, alignItems: 'center', backgroundColor: '#1D5C4D', borderColor: '#1D5C4D' },
  timerLabel: { color: '#B9D7C7', fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  timer: { color: '#FFFFFF', fontSize: 44, fontWeight: '700', marginVertical: 4, letterSpacing: -1 },
  doneTitle: { color: ink, fontSize: 17, fontWeight: '700' },
  reportRow: { flexDirection: 'row', alignItems: 'center' },
  mapBox: { height: 190, overflow: 'hidden', borderRadius: 17, borderWidth: 1, borderColor: colors.line },
  walkBox: { gap: 2 },
  walkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  videoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  thumb: { height: 56, width: 96, borderRadius: 10, backgroundColor: pale },
  reportIcon: { height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
});
