import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { racingApi } from '@/lib/racingApi';
import { useRouter } from 'expo-router';

interface RaceInfo {
  race_id: string;
  course: string;
  off_time: string;
  distance: string;
  field_size: string;
}

export default function NextRaces() {
  const router = useRouter();
  const [races, setRaces] = useState<RaceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadNextRaces();

    const interval = setInterval(() => {
      loadNextRaces();
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  const loadNextRaces = async () => {
    try {
      setError(null);
      const response = await racingApi.getRacecardsToday();

      if (!response || !response.racecards) {
        setError('No race data available');
        setLoading(false);
        return;
      }

      const now = new Date();
      const upcomingRaces = response.racecards
        .filter((race: RaceInfo) => {
          const raceTime = new Date(race.off_time);
          return raceTime > now;
        })
        .sort((a: RaceInfo, b: RaceInfo) => {
          return new Date(a.off_time).getTime() - new Date(b.off_time).getTime();
        })
        .slice(0, 5);

      setRaces(upcomingRaces);
      setLoading(false);
    } catch (error) {
      console.error('Error loading next races:', error);
      setError('Failed to load races');
      setLoading(false);
    }
  };

  const getTimeUntilRace = (offTime: string) => {
    const now = new Date();
    const raceTime = new Date(offTime);
    const diff = raceTime.getTime() - now.getTime();

    if (diff < 0) return 'OFF';

    const minutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  };

  const getTimeColor = (offTime: string) => {
    const now = new Date();
    const raceTime = new Date(offTime);
    const diff = raceTime.getTime() - now.getTime();
    const minutes = Math.floor(diff / (60 * 1000));

    if (minutes < 5) return '#FF3B30';
    if (minutes < 15) return '#FF9500';
    return '#34C759';
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🐎 UK & IRELAND RACES</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/racing')}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading races...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : races.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No upcoming races</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.racesContainer}
        >
          {races.map((race) => (
            <TouchableOpacity
              key={race.race_id}
              style={styles.raceCard}
              onPress={() => router.push('/(tabs)/racing')}
            >
              <View style={styles.raceHeader}>
                <Text style={styles.timeText} numberOfLines={1}>
                  {new Date(race.off_time).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Europe/London',
                    hour12: false,
                  })}
                </Text>
                <Text style={styles.venueName} numberOfLines={1}>
                  {race.course}
                </Text>
              </View>

              <View style={styles.raceInfo}>
                <View
                  style={[
                    styles.timeBadge,
                    { backgroundColor: getTimeColor(race.off_time) },
                  ]}
                >
                  <Text style={styles.timeBadgeText}>
                    {getTimeUntilRace(race.off_time)}
                  </Text>
                </View>
                <Text style={styles.distanceText}>{race.distance}</Text>
              </View>

              <View style={styles.raceFooter}>
                <Text style={styles.runnersText}>
                  {race.field_size} runners
                </Text>
                <ChevronRight size={14} color="#8E8E93" />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1C1C1E',
    paddingVertical: 16,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  racesContainer: {
    paddingHorizontal: 12,
    gap: 8,
  },
  raceCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 10,
    padding: 12,
    width: 180,
    marginHorizontal: 4,
  },
  raceHeader: {
    marginBottom: 8,
  },
  timeText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  venueName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  raceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  timeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  timeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  distanceText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  raceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  runnersText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  errorContainer: {
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#FF3B30',
  },
  emptyContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#8E8E93',
  },
});
