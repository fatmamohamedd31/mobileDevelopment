import React, { useState } from 'react';
import { SafeAreaView, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppProvider } from '../context/AppProvider';
import { AuthProvider, useAuth } from '../context/AuthProvider';
import AuthScreen from "../components/screens/fatma'sScreens/AuthScreen";
import { green, styles } from '../ui';
import type { Screen } from '../ui';

import BranchDetailsScreen from "../components/screens/fatma'sScreens/BranchDetailsScreen";
import HomeScreen from "../components/screens/fatma'sScreens/HomeScreen";
import SearchScreen from "../components/screens/fatma'sScreens/searchScreen";

import BranchComparisonScreen from "../components/screens/hana'sScreens/BranchComparisonScreen";
import LiveQueueStatusScreen from "../components/screens/hana'sScreens/LiveQueueStatusScreen";
import QueueTrendsScreen from "../components/screens/hana'sScreens/QueueTrendsScreen";

import BestTimeScreen from "../components/screens/laila'sScreens/BestTimeScreen";
import PlannerScreen from "../components/screens/laila'sScreens/PlannerScreen";
import AlertsScreen from "../components/screens/laila'sScreens/AlertsScreen";

import CheckInScreen from "../components/screens/salma'sScreens/CheckInScreen";
import VisitHistoryScreen from "../components/screens/salma'sScreens/VisitHistoryScreen";
import ProfileScreen from "../components/screens/salma'sScreens/ProfileScreen";

// Bottom tab bar, shown on the four top-level screens (Salma's screens have no back button)
const TABS: { key: Screen; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'home', label: 'Home', icon: 'home-outline' },
  { key: 'checkIn', label: 'Check in', icon: 'location-outline' },
  { key: 'history', label: 'History', icon: 'time-outline' },
  { key: 'profile', label: 'Profile', icon: 'person-outline' },
];

function TabBar({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: '#E5E4DC',
        backgroundColor: '#FFFDF8',
        paddingBottom: 10,
      }}
    >
      {TABS.map((t) => (
        <TouchableOpacity
          key={t.key}
          onPress={() => setScreen(t.key)}
          style={{ flex: 1, alignItems: 'center', paddingTop: 8 }}
        >
          <Ionicons name={t.icon} size={22} color={screen === t.key ? green : '#87918A'} />
          <Text style={{ fontSize: 11, marginTop: 2, color: screen === t.key ? green : '#87918A' }}>
            {t.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function MainApp() {
  const { session } = useAuth();
  const userName = (typeof session?.user.user_metadata?.full_name === 'string' && session.user.user_metadata.full_name.trim()) || session?.user.email?.split('@')[0] || 'there';
  const [screen, setScreen] = useState<Screen>('home');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [branchId, setBranchId] = useState<string | null>(null); // selected branch

  const openBranch = (id: string) => {
    setBranchId(id);
    setScreen('branch');
  };
  const back = () => setScreen('home');
  const showTabs = TABS.some((t) => t.key === screen);

  return (
    <AppProvider>{/* opens SQLite once and injects the repositories */}
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1 }}>
          {screen === 'home' && (
            <HomeScreen
              setScreen={setScreen}
              setCategory={setCategory}
              openBranch={openBranch}
              query={query}
              setQuery={setQuery}
              userName={userName}
            />
          )}
          {screen === 'search' && (
            <SearchScreen
              query={query}
              setQuery={setQuery}
              category={category}
              setCategory={setCategory}
              openBranch={openBranch}
              onBack={back}
            />
          )}
          {screen === 'branch' && (
            <BranchDetailsScreen goBack={back} branchId={branchId} goPlan={() => setScreen('planner')} />
          )}
          {screen === 'queue' && (
            <LiveQueueStatusScreen goBack={back} branchId={branchId} goPlan={() => setScreen('planner')} />
          )}
          {screen === 'compare' && (
            <BranchComparisonScreen
              goBack={back}
              openQueue={(id) => {
                setBranchId(id);
                setScreen('queue');
              }}
            />
          )}
          {screen === 'trends' && <QueueTrendsScreen goBack={back} branchId={branchId} />}
          {screen === 'bestTime' && <BestTimeScreen goBack={back} onPlanVisit={() => setScreen('planner')} />}
          {screen === 'planner' && <PlannerScreen goBack={back} />}
          {screen === 'notifications' && <AlertsScreen goBack={back} />}
          {screen === 'checkIn' && <CheckInScreen />}
          {screen === 'history' && <VisitHistoryScreen />}
          {screen === 'profile' && <ProfileScreen onLoggedOut={back} />}
        </View>
        {showTabs && <TabBar screen={screen} setScreen={setScreen} />}
      </SafeAreaView>
    </AppProvider>
  );
}
function AuthenticatedApp() {
  const { session } = useAuth();
  return session ? <MainApp /> : <AuthScreen />;
}

export default function Index() {
  return <AuthProvider><AuthenticatedApp /></AuthProvider>;
}




