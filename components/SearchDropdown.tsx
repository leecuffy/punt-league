import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Keyboard,
  Platform,
} from 'react-native';
import { Search, X, Clock, MapPin, Trophy } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { analytics } from '@/lib/analytics';

interface SearchResult {
  id: string;
  type: 'soccer' | 'race' | 'horse' | 'event';
  title: string;
  subtitle: string;
  details?: string;
  time?: string;
  data?: any;
}

interface SearchDropdownProps {
  visible: boolean;
  onClose: () => void;
}

export default function SearchDropdown({ visible, onClose }: SearchDropdownProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      setSearchQuery('');
      setResults([]);
      setLoading(false);
    }
  }, [visible]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchQuery.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    searchTimeoutRef.current = setTimeout(() => {
      performSearch(searchQuery);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  async function performSearch(query: string) {
    try {
      const searchTerm = `%${query}%`;
      const allResults: SearchResult[] = [];

      const [soccerResults, raceResults, runnerResults, eventResults] = await Promise.all([
        supabase
          .from('soccer_fixtures')
          .select(`
            id,
            home_team,
            away_team,
            league_name,
            start_time,
            venue
          `)
          .or(`home_team.ilike.${searchTerm},away_team.ilike.${searchTerm},league_name.ilike.${searchTerm}`)
          .gte('start_time', new Date().toISOString())
          .order('start_time', { ascending: true })
          .limit(15),

        supabase
          .from('races')
          .select(`
            id,
            race_number,
            post_time,
            distance,
            race_type,
            venue_id,
            racing_venues!inner(name, location)
          `)
          .gte('post_time', new Date().toISOString())
          .order('post_time', { ascending: true })
          .limit(15),

        supabase
          .from('race_runners')
          .select(`
            id,
            horse_name,
            jockey_name,
            trainer_name,
            current_odds,
            race_id,
            races!inner(
              id,
              race_number,
              post_time,
              venue_id,
              racing_venues!inner(name)
            )
          `)
          .or(`horse_name.ilike.${searchTerm},jockey_name.ilike.${searchTerm},trainer_name.ilike.${searchTerm}`)
          .limit(15),

        supabase
          .from('events')
          .select(`
            id,
            event_name,
            home_team,
            away_team,
            league,
            venue,
            start_time,
            sport_id,
            sports!inner(name, icon)
          `)
          .or(`event_name.ilike.${searchTerm},home_team.ilike.${searchTerm},away_team.ilike.${searchTerm},league.ilike.${searchTerm},venue.ilike.${searchTerm}`)
          .eq('status', 'upcoming')
          .order('start_time', { ascending: true })
          .limit(10),
      ]);

      if (soccerResults.data) {
        soccerResults.data.forEach((fixture) => {
          const timeUntil = getTimeUntilMatch(fixture.start_time);
          allResults.push({
            id: fixture.id,
            type: 'soccer',
            title: `${fixture.home_team} vs ${fixture.away_team}`,
            subtitle: fixture.league_name,
            details: fixture.venue,
            time: timeUntil,
            data: fixture,
          });
        });
      }

      if (raceResults.data) {
        raceResults.data
          .filter((race: any) => {
            const venueName = race.racing_venues?.name || '';
            return venueName.toLowerCase().includes(query.toLowerCase());
          })
          .forEach((race: any) => {
            const timeUntil = getTimeUntilRace(race.post_time);
            allResults.push({
              id: race.id,
              type: 'race',
              title: `${race.racing_venues?.name || 'Unknown Venue'} - Race ${race.race_number}`,
              subtitle: `${race.distance}m • ${race.race_type}`,
              time: timeUntil,
              data: race,
            });
          });
      }

      if (runnerResults.data) {
        runnerResults.data.forEach((runner: any) => {
          const venueName = runner.races?.racing_venues?.name || 'Unknown Venue';
          const odds = runner.current_odds ? `${runner.current_odds.toFixed(2)}` : 'TBA';
          allResults.push({
            id: runner.id,
            type: 'horse',
            title: runner.horse_name,
            subtitle: `${venueName} - Race ${runner.races?.race_number || '?'}`,
            details: `Jockey: ${runner.jockey_name} • Odds: ${odds}`,
            data: runner,
          });
        });
      }

      if (eventResults.data) {
        eventResults.data.forEach((event: any) => {
          const timeUntil = getTimeUntilMatch(event.start_time);
          allResults.push({
            id: event.id,
            type: 'event',
            title: event.event_name,
            subtitle: `${event.sports?.icon || '🏆'} ${event.sports?.name || 'Sport'}`,
            details: event.league || event.venue,
            time: timeUntil,
            data: event,
          });
        });
      }

      setResults(allResults.slice(0, 50));

      await analytics.trackEvent('search', JSON.stringify({
        query,
        results_count: allResults.length,
      }));
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function getTimeUntilMatch(startTime: string): string {
    const now = new Date();
    const start = new Date(startTime);
    const diffMs = start.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays}d`;
    if (diffHours > 0) return `${diffHours}h`;
    if (diffMins > 0) return `${diffMins}m`;
    return 'Starting soon';
  }

  function getTimeUntilRace(postTime: string): string {
    const now = new Date();
    const post = new Date(postTime);
    const diffMs = post.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);

    if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m`;
    if (diffMins > 0) return `${diffMins}m`;
    return 'Racing now';
  }

  function handleResultPress(result: SearchResult) {
    analytics.trackEvent('search_result_clicked', JSON.stringify({
      type: result.type,
      query: searchQuery,
    }));

    if (Platform.OS !== 'web') {
      Keyboard.dismiss();
    }
    onClose();

    switch (result.type) {
      case 'soccer':
        router.push('/(tabs)/soccer');
        break;
      case 'race':
      case 'horse':
        router.push('/(tabs)/racing');
        break;
      case 'event':
        router.push('/(tabs)');
        break;
    }
  }

  function handleClearSearch() {
    setSearchQuery('');
    setResults([]);
  }

  function handleBackdropPress() {
    if (Platform.OS !== 'web') {
      Keyboard.dismiss();
    }
    onClose();
  }

  if (!visible) return null;

  return (
    <View style={styles.container}>
      <Pressable style={styles.backdrop} onPress={handleBackdropPress} />

      <View style={styles.dropdown}>
        <View style={styles.searchBar}>
          <Search size={20} color={colors.gray[500]} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search matches, races, horses..."
            placeholderTextColor={colors.gray[500]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch} style={styles.clearButton}>
              <X size={18} color={colors.gray[500]} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={styles.resultsContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.loadingText}>Searching...</Text>
            </View>
          )}

          {!loading && searchQuery.length < 2 && (
            <View style={styles.emptyState}>
              <Search size={48} color={colors.gray[700]} />
              <Text style={styles.emptyTitle}>Start typing to search</Text>
              <Text style={styles.emptySubtitle}>
                Find matches, races, horses, and more
              </Text>
            </View>
          )}

          {!loading && searchQuery.length >= 2 && results.length === 0 && (
            <View style={styles.emptyState}>
              <Search size={48} color={colors.gray[700]} />
              <Text style={styles.emptyTitle}>No results found</Text>
              <Text style={styles.emptySubtitle}>
                Try searching for something else
              </Text>
            </View>
          )}

          {!loading && results.length > 0 && (
            <View style={styles.results}>
              {getCategorizedResults().map((category) => (
                <View key={category.title} style={styles.categorySection}>
                  <Text style={styles.categoryTitle}>{category.title}</Text>
                  {category.items.map((result) => (
                    <TouchableOpacity
                      key={result.id}
                      style={styles.resultCard}
                      onPress={() => handleResultPress(result)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.resultIcon}>
                        {result.type === 'soccer' && <Trophy size={20} color={colors.primary} />}
                        {result.type === 'race' && <MapPin size={20} color={colors.primary} />}
                        {result.type === 'horse' && <Trophy size={20} color={colors.primary} />}
                        {result.type === 'event' && <Trophy size={20} color={colors.primary} />}
                      </View>

                      <View style={styles.resultContent}>
                        <Text style={styles.resultTitle} numberOfLines={1}>
                          {result.title}
                        </Text>
                        <Text style={styles.resultSubtitle} numberOfLines={1}>
                          {result.subtitle}
                        </Text>
                        {result.details && (
                          <Text style={styles.resultDetails} numberOfLines={1}>
                            {result.details}
                          </Text>
                        )}
                      </View>

                      {result.time && (
                        <View style={styles.timeContainer}>
                          <Clock size={14} color={colors.gray[600]} />
                          <Text style={styles.timeText}>{result.time}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );

  function getCategorizedResults() {
    const categories = [
      {
        title: 'Football Matches',
        items: results.filter((r) => r.type === 'soccer'),
      },
      {
        title: 'Horse Races',
        items: results.filter((r) => r.type === 'race'),
      },
      {
        title: 'Horses & Runners',
        items: results.filter((r) => r.type === 'horse'),
      },
      {
        title: 'Other Events',
        items: results.filter((r) => r.type === 'event'),
      },
    ];

    return categories.filter((cat) => cat.items.length > 0);
  }
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  dropdown: {
    backgroundColor: colors.darkCard,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    paddingTop: 60,
    paddingBottom: 16,
    maxHeight: '70%',
    borderBottomWidth: 1,
    borderBottomColor: colors.border.gold,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.darkBg,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.white,
    padding: 0,
  },
  clearButton: {
    padding: 4,
  },
  resultsContainer: {
    flex: 1,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.gray[500],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.white,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
  },
  results: {
    paddingHorizontal: 16,
  },
  categorySection: {
    marginBottom: 24,
  },
  categoryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.darkBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  resultIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultContent: {
    flex: 1,
    gap: 4,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  resultSubtitle: {
    fontSize: 13,
    color: colors.gray[500],
  },
  resultDetails: {
    fontSize: 12,
    color: colors.gray[600],
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.darkCard,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.gray[500],
  },
});
