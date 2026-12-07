import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BranchCard,
  Header,
  SearchBox,
  green,
  ink,
  styles,
} from '../../../ui';
import { useSearchViewModel } from '../../../viewmodels/useSearchViewModel';
import { toCardBranch } from '../../../utils/uiAdapter';
import type { SortOrder } from '../../../models/types';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  openBranch: (id: string) => void;
  onBack: () => void;
};

// value = what is stored in `category` (the same values Home sends), label = what the chip shows.
// Using the same values on both screens keeps the right chip highlighted after tapping a Home category.
const CATEGORIES = [
  { value: 'All', label: 'All' },
  { value: 'Bank', label: 'Banks' },
  { value: 'Clinic', label: 'Clinics' },
  { value: 'Government', label: 'Government' },
];
const DISTANCE_OPTIONS = [5, 10, 25];
const WAIT_OPTIONS = [15, 30, 60];
const sortOptions: SortOrder[] = ['Recommended', 'Shortest wait', 'Nearest'];

export default function SearchScreen({
  query,
  setQuery,
  category,
  setCategory,
  openBranch,
  onBack,
}: Props) {
  const [filtersVisible, setFiltersVisible] = useState(false);
  // back end: Google Places results + debounced, sanitised search + filtering (see useSearchViewModel)
  const vm = useSearchViewModel(query, category);
  const { results, distanceLimit, setDistanceLimit, waitLimit, setWaitLimit, sortOrder, setSortOrder } = vm;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Back to home"
        onPress={onBack}
        style={localStyles.backButton}
      >
        <Ionicons name="arrow-back" size={20} color={ink} />
        <Text style={localStyles.backLabel}>Back</Text>
      </TouchableOpacity>
      <Header title="Find a service" subtitle="A BETTER VISIT STARTS HERE" />

      <SearchBox
        value={query}
        onChange={setQuery}
        placeholder="Service, branch or area"
      />

      {vm.recent.length > 0 && (
        <View style={localStyles.recentBlock}>
          <View style={localStyles.recentHeader}>
            <Text style={localStyles.recentTitle}>Recent searches</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear recent searches" onPress={vm.clearRecent}>
              <Text style={localStyles.recentClear}>Clear</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {vm.recent.map((item) => (
              <TouchableOpacity key={item.id} accessibilityRole="button" onPress={() => setQuery(item.query)} style={styles.chip}>
                <Text style={styles.chipText}>{item.query}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.filterHeader}>
        <Text style={styles.sectionTitle}>Explore nearby</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Show search filters"
          onPress={() => setFiltersVisible((visible) => !visible)}
          style={styles.filterButton}
        >
          <Ionicons name="options-outline" size={17} color={green} />
          <Text style={styles.filterText}>Filters</Text>
          <View style={styles.filterBadge}>
            <Text style={styles.filterBadgeText}>{vm.activeFilters}</Text>
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
      >
        {CATEGORIES.map((item) => (
          <TouchableOpacity
            key={item.value}
            onPress={() => setCategory(item.value)}
            style={[styles.chip, category === item.value && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                category === item.value && styles.chipTextActive,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.filterSummary}>
        <Ionicons name="navigate-outline" size={15} color={green} />
        <Text style={styles.filterSummaryText}>Within {distanceLimit} km</Text>
        <View style={styles.summaryDivider} />
        <Ionicons name="hourglass-outline" size={14} color={green} />
        <Text style={styles.filterSummaryText}>Under {waitLimit} min wait</Text>
      </View>

      {filtersVisible && (
        <View style={localStyles.filterPanel}>
          <Text style={localStyles.panelTitle}>Distance</Text>
          <View style={localStyles.optionRow}>
            {DISTANCE_OPTIONS.map((distance) => (
              <TouchableOpacity
                key={distance}
                onPress={() => setDistanceLimit(distance)}
                style={[
                  localStyles.option,
                  distanceLimit === distance && localStyles.selectedOption,
                ]}
              >
                <Text
                  style={[
                    localStyles.optionText,
                    distanceLimit === distance && localStyles.selectedOptionText,
                  ]}
                >
                  {distance} km
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={localStyles.panelTitle}>Maximum wait</Text>
          <View style={localStyles.optionRow}>
            {WAIT_OPTIONS.map((wait) => (
              <TouchableOpacity
                key={wait}
                onPress={() => setWaitLimit(wait)}
                style={[
                  localStyles.option,
                  waitLimit === wait && localStyles.selectedOption,
                ]}
              >
                <Text
                  style={[
                    localStyles.optionText,
                    waitLimit === wait && localStyles.selectedOptionText,
                  ]}
                >
                  {wait} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <View style={styles.resultHeader}>
        <Text style={styles.resultCount}>{results.length} places near you</Text>
        <View style={localStyles.sortGroup}>
          {sortOptions.map((option) => (
            <TouchableOpacity
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: sortOrder === option }}
              onPress={() => setSortOrder(option)}
              style={[
                localStyles.sortOption,
                sortOrder === option && localStyles.activeSortOption,
              ]}
            >
              <Text
                style={[
                  localStyles.sortOptionText,
                  sortOrder === option && localStyles.activeSortText,
                ]}
              >
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {!!vm.warning && <Text style={styles.emptyCopy}>{vm.warning}</Text>}
      {vm.loading && <ActivityIndicator color={green} style={{ marginVertical: 16 }} />}

      {results.map((branch) => (
        <BranchCard
          key={branch.id}
          branch={toCardBranch(branch)}
          onPress={() => openBranch(branch.id)}
        />
      ))}

      {!vm.loading && results.length === 0 && (
        <View style={styles.empty}>
          <Ionicons name="search-outline" size={30} color="#91A59B" />
          <Text style={styles.emptyTitle}>No places found</Text>
          <Text style={styles.emptyCopy}>
            Try a wider distance or a shorter search.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  backButton: { alignSelf: 'flex-start', minWidth: 76, height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, marginBottom: 8, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9EDE6' },
  backLabel: { color: ink, fontSize: 13, fontWeight: '600' },
  recentBlock: { marginBottom: 14 },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  recentTitle: { color: ink, fontSize: 11, fontWeight: '700' },
  recentClear: { color: green, fontSize: 10, fontWeight: '700' },
  filterPanel: {
    padding: 13,
    marginTop: -8,
    marginBottom: 16,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9EDE6',
  },
  panelTitle: {
    marginBottom: 8,
    color: ink,
    fontSize: 11,
    fontWeight: '700',
  },
  optionRow: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 13,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F4F6F1',
  },
  selectedOption: { backgroundColor: '#E4F0E7' },
  optionText: { color: '#68776F', fontSize: 10, fontWeight: '600' },
  selectedOptionText: { color: green },
  sortGroup: { flexDirection: 'row', gap: 4 },
  sortOption: { paddingHorizontal: 6, paddingVertical: 5, borderRadius: 8 },
  activeSortOption: { backgroundColor: '#EAF2EB' },
  sortOptionText: { color: '#85928B', fontSize: 8 },
  activeSortText: { color: green, fontWeight: '700' },
});


