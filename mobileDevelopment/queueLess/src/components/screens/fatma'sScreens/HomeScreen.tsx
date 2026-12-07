import React from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BranchCard,
  Header,
  IconButton,
  SearchBox,
  green,
  ink,
  muted,
  styles,
} from '../../../ui';
import type { Screen } from '../../../ui';
import { useHomeViewModel } from '../../../viewmodels/useHomeViewModel';
import { toCardBranch } from '../../../utils/uiAdapter';

type Props = {
  setScreen: (screen: Screen) => void;
  setCategory: (category: string) => void;
  openBranch: (id: string) => void;
  query: string;
  setQuery: (value: string) => void;
  userName: string;
};

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** One "Smart Planning" row. Same look as the three hand-written rows in the prototype. */
function PlanCard({
  title, subtitle, icon, bg, iconBg, accent, onPress,
}: {
  title: string; subtitle: string; icon: IconName;
  bg: string; iconBg: string; accent: string; onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        backgroundColor: bg,
        borderRadius: 18,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          backgroundColor: iconBg,
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 13,
        }}
      >
        <Ionicons name={icon} size={24} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: ink, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: muted, fontSize: 12, marginTop: 4 }}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={accent} />
    </TouchableOpacity>
  );
}

/** One "Queue tools" tile. */
function QueueTool({
  title, subtitle, icon, iconColor, iconBg, onPress,
}: {
  title: string; subtitle: string; icon: IconName;
  iconColor: string; iconBg?: string; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.queueTool} onPress={onPress}>
      <View style={[styles.queueToolIcon, iconBg ? { backgroundColor: iconBg } : null]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.queueToolTitle}>{title}</Text>
      <Text style={styles.queueToolSub}>{subtitle}</Text>
      <Ionicons name="arrow-forward" size={15} color={green} />
    </TouchableOpacity>
  );
}

const CATEGORIES: { label: string; filter: string; icon: IconName; tint: string; color: string }[] = [
  { label: 'Banks', filter: 'Bank', icon: 'business-outline', tint: '#E9F0E6', color: '#537653' },
  { label: 'Clinics', filter: 'Clinic', icon: 'medkit-outline', tint: '#F9EDE7', color: '#C47A57' },
  { label: 'Government', filter: 'Government', icon: 'documents-outline', tint: '#E9EDF6', color: '#607EAE' },
];

export default function HomeScreen({
  setScreen,
  setCategory,
  openBranch,
  query,
  setQuery,
  userName,
}: Props) {
  const vm = useHomeViewModel(); // back end: nearby branches (Google Places), GPS, unread alerts
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Date()
    .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    .toUpperCase();

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Header
        title={`${greeting}, ${userName}`}
        subtitle={today}
        right={
          <IconButton
            name="notifications-outline"
            onPress={() => setScreen('notifications' as Screen)}
          />
        }
      />

      <TouchableOpacity style={styles.locationRow}>
        <Ionicons name="location" size={16} color={green} />
        <Text style={styles.locationText}>Cairo, Egypt</Text>
        <Ionicons name="chevron-down" size={14} color={muted} />
      </TouchableOpacity>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.heroOverline}>YOUR TIME, WELL SPENT</Text>
          <Text style={styles.heroTitle}>
            {'Skip the\n'}long wait.
          </Text>
          <Text style={styles.heroCopy}>Find the right place, at the right time.</Text>
        </View>
        <View style={styles.heroArt}>
          <View style={styles.clockFace}>
            <Ionicons name="time-outline" size={42} color="#D9EEE3" />
            <Text style={styles.clockLabel}>12 min</Text>
          </View>
          <View style={styles.heroSpark}>
            <Ionicons name="sparkles" size={15} color="#F4D58D" />
          </View>
        </View>
      </View>

      <SearchBox
        value={query}
        onChange={setQuery}
        onFocus={() => setScreen('search')}
        placeholder="What do you need today?"
      />

      {/* Browse services */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Browse services</Text>
        <TouchableOpacity onPress={() => setScreen('search')}>
          <Text style={styles.link}>See all</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.categories}>
        {CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c.label}
            onPress={() => {
              setCategory(c.filter);
              setScreen('search');
            }}
            style={styles.category}
          >
            <View style={[styles.categoryIcon, { backgroundColor: c.tint }]}>
              <Ionicons name={c.icon} size={21} color={c.color} />
            </View>
            <Text style={styles.categoryLabel}>{c.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Nearby branches */}
      <View style={styles.sectionHead}>
        <View>
          <Text style={styles.sectionTitle}>Nearby branches</Text>
          <Text style={styles.sectionSub}>Live updates around you</Text>
        </View>
        <TouchableOpacity style={styles.mapLink} onPress={() => setScreen('search')}>
          <Ionicons name="map-outline" size={15} color={green} />
          <Text style={styles.link}>Map</Text>
        </TouchableOpacity>
      </View>
      {!!vm.notice && <Text style={styles.sectionSub}>{vm.notice}</Text>}
      {vm.loading ? (
        <ActivityIndicator color={green} style={{ marginVertical: 16 }} />
      ) : (
        vm.nearby.map((b) => (
          <BranchCard key={b.id} branch={toCardBranch(b)} onPress={() => openBranch(b.id)} />
        ))
      )}

      {/* Queue tools */}
      <View style={styles.sectionHead}>
        <View>
          <Text style={styles.sectionTitle}>Queue tools</Text>
          <Text style={styles.sectionSub}>Plan around the crowd</Text>
        </View>
        <Ionicons name="analytics-outline" size={19} color={green} />
      </View>
      <View style={styles.queueTools}>
        <QueueTool
          title="Live queue" subtitle="See the latest wait"
          icon="pulse-outline" iconColor={green}
          onPress={() => setScreen('queue')}
        />
        <QueueTool
          title="Compare" subtitle="Nearby branches"
          icon="git-compare-outline" iconColor="#A2773E" iconBg="#F3EEE3"
          onPress={() => setScreen('compare')}
        />
        <QueueTool
          title="Queue trends" subtitle="Find a quieter time"
          icon="bar-chart-outline" iconColor="#607EAE" iconBg="#E9EDF6"
          onPress={() => setScreen('trends')}
        />
      </View>

      {/* Smart Planning */}
      <View style={styles.sectionHead}>
        <View>
          <Text style={styles.sectionTitle}>Smart Planning</Text>
          <Text style={styles.sectionSub}>Make your next visit easier</Text>
        </View>
        <Ionicons name="calendar-outline" size={20} color={green} />
      </View>
      <View style={{ gap: 12, marginBottom: 20 }}>
        <PlanCard
          title="Best Time to Visit" subtitle="Discover quieter days and time slots"
          icon="time-outline" bg="#E9F3EC" iconBg="#D4E9DA" accent={green}
          onPress={() => setScreen('bestTime' as Screen)}
        />
        <PlanCard
          title="Visit Planner" subtitle="Choose a branch, date, and time"
          icon="calendar-outline" bg="#F3EEE3" iconBg="#E9DEC8" accent="#A2773E"
          onPress={() => setScreen('planner' as Screen)}
        />
        <PlanCard
          title="Notifications & Alerts" subtitle="Get updates when queues become shorter"
          icon="notifications-outline" bg="#E9EDF6" iconBg="#D9E1F0" accent="#607EAE"
          onPress={() => setScreen('notifications' as Screen)}
        />
      </View>

      {/* Recently viewed */}
      <View style={styles.recentRow}>
        <View style={styles.recentIcon}>
          <Ionicons name="time-outline" size={18} color={green} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.recentTitle}>Recently viewed</Text>
          <Text style={styles.recentSub}>Dokki Civil Registry · yesterday</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color="#98A29D" />
      </View>
    </ScrollView>
  );
}



