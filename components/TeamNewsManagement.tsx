import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Calendar, Users, AlertCircle, CheckCircle2, Newspaper } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface Fixture {
  id: number;
  league_name: string;
  home_team: string;
  away_team: string;
  start_time: string;
  team_news: any;
  team_news_posted: boolean;
  is_major_match: boolean;
}

export function TeamNewsManagement() {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFixture, setSelectedFixture] = useState<Fixture | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [homeLineup, setHomeLineup] = useState('');
  const [awayLineup, setAwayLineup] = useState('');
  const [injuries, setInjuries] = useState('');
  const [formGuide, setFormGuide] = useState('');
  const [bettingInsights, setBettingInsights] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    loadUpcomingFixtures();
  }, []);

  async function loadUpcomingFixtures() {
    try {
      setLoading(true);

      const { data: fixturesData, error } = await supabase
        .from('soccer_fixtures')
        .select(`
          id,
          league_name,
          start_time,
          team_news,
          team_news_posted,
          is_major_match,
          home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(name),
          away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(name)
        `)
        .eq('league_name', 'England Premier League')
        .eq('status', 'upcoming')
        .gte('start_time', new Date().toISOString())
        .lte('start_time', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
        .order('start_time', { ascending: true })
        .limit(20);

      if (error) throw error;

      const formattedFixtures = fixturesData?.map((f: any) => ({
        id: f.id,
        league_name: f.league_name,
        home_team: f.home_team?.name || 'Unknown',
        away_team: f.away_team?.name || 'Unknown',
        start_time: f.start_time,
        team_news: f.team_news,
        team_news_posted: f.team_news_posted,
        is_major_match: f.is_major_match,
      })) || [];

      setFixtures(formattedFixtures);
    } catch (error) {
      console.error('Error loading fixtures:', error);
      Alert.alert('Error', 'Failed to load fixtures');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function selectFixture(fixture: Fixture) {
    setSelectedFixture(fixture);
    setEditMode(true);

    if (fixture.team_news) {
      setHomeLineup(fixture.team_news.home_lineup || '');
      setAwayLineup(fixture.team_news.away_lineup || '');
      setInjuries(fixture.team_news.injuries || '');
      setFormGuide(fixture.team_news.form_guide || '');
      setBettingInsights(fixture.team_news.betting_insights || '');
      setNotes(fixture.team_news.notes || '');
    } else {
      setHomeLineup('');
      setAwayLineup('');
      setInjuries('');
      setFormGuide('');
      setBettingInsights('');
      setNotes('');
    }
  }

  function cancelEdit() {
    setSelectedFixture(null);
    setEditMode(false);
    setHomeLineup('');
    setAwayLineup('');
    setInjuries('');
    setFormGuide('');
    setBettingInsights('');
    setNotes('');
  }

  async function saveTeamNews() {
    if (!selectedFixture) return;

    try {
      const teamNewsData = {
        home_lineup: homeLineup,
        away_lineup: awayLineup,
        injuries: injuries,
        form_guide: formGuide,
        betting_insights: bettingInsights,
        notes: notes,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('soccer_fixtures')
        .update({
          team_news: teamNewsData,
          team_news_updated_at: new Date().toISOString(),
        })
        .eq('id', selectedFixture.id);

      if (error) throw error;

      Alert.alert('Success', 'Team news saved successfully');
      cancelEdit();
      loadUpcomingFixtures();
    } catch (error) {
      console.error('Error saving team news:', error);
      Alert.alert('Error', 'Failed to save team news');
    }
  }

  async function markAsMajorMatch(fixtureId: number, isMajor: boolean) {
    try {
      const { error } = await supabase
        .from('soccer_fixtures')
        .update({ is_major_match: isMajor })
        .eq('id', fixtureId);

      if (error) throw error;

      Alert.alert('Success', isMajor ? 'Marked as major match' : 'Removed major match status');
      loadUpcomingFixtures();
    } catch (error) {
      console.error('Error updating major match status:', error);
      Alert.alert('Error', 'Failed to update match status');
    }
  }

  async function resetPostStatus(fixtureId: number) {
    try {
      const { error } = await supabase
        .from('soccer_fixtures')
        .update({ team_news_posted: false })
        .eq('id', fixtureId);

      if (error) throw error;

      Alert.alert('Success', 'Post status reset - fixture can be posted again');
      loadUpcomingFixtures();
    } catch (error) {
      console.error('Error resetting post status:', error);
      Alert.alert('Error', 'Failed to reset post status');
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const hoursUntil = (date.getTime() - now.getTime()) / (1000 * 60 * 60);

    const formatted = date.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

    if (hoursUntil < 2) {
      return `${formatted} (${Math.round(hoursUntil * 60)} mins)`;
    } else if (hoursUntil < 24) {
      return `${formatted} (${Math.round(hoursUntil)} hrs)`;
    }
    return formatted;
  }

  if (editMode && selectedFixture) {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <Newspaper color="#3b82f6" size={24} />
          <Text style={styles.headerTitle}>Edit Team News</Text>
        </View>

        <View style={styles.fixtureHeader}>
          <Text style={styles.fixtureTitle}>
            {selectedFixture.home_team} vs {selectedFixture.away_team}
          </Text>
          <Text style={styles.fixtureTime}>{formatDate(selectedFixture.start_time)}</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{selectedFixture.home_team} Lineup</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={homeLineup}
            onChangeText={setHomeLineup}
            placeholder="Formation, starting XI, substitutes..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{selectedFixture.away_team} Lineup</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={awayLineup}
            onChangeText={setAwayLineup}
            placeholder="Formation, starting XI, substitutes..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Injuries & Suspensions</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={injuries}
            onChangeText={setInjuries}
            placeholder="List injured/suspended players..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Form Guide</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={formGuide}
            onChangeText={setFormGuide}
            placeholder="Recent results, statistics..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Betting Insights</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={bettingInsights}
            onChangeText={setBettingInsights}
            placeholder="Value bets, odds analysis..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Additional Notes</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Manager quotes, tactical notes..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.cancelButton} onPress={cancelEdit}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveButton} onPress={saveTeamNews}>
            <Text style={styles.saveButtonText}>Save Team News</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Newspaper color="#3b82f6" size={24} />
        <Text style={styles.headerTitle}>Team News Management</Text>
      </View>

      <Text style={styles.description}>
        Add team news to Premier League fixtures. Pre-match posts will be automatically generated 1 hour before kickoff.
      </Text>

      <ScrollView
        style={styles.fixturesList}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadUpcomingFixtures} />}
      >
        {fixtures.map((fixture) => (
          <View key={fixture.id} style={styles.fixtureCard}>
            <View style={styles.fixtureCardHeader}>
              <View style={styles.fixtureTeams}>
                <Text style={styles.fixtureTeamsText}>
                  {fixture.home_team} vs {fixture.away_team}
                </Text>
                {fixture.is_major_match && (
                  <View style={styles.majorMatchBadge}>
                    <Text style={styles.majorMatchText}>MAJOR</Text>
                  </View>
                )}
              </View>
              <Text style={styles.fixtureDate}>{formatDate(fixture.start_time)}</Text>
            </View>

            <View style={styles.fixtureStatus}>
              {fixture.team_news ? (
                <View style={styles.statusBadge}>
                  <CheckCircle2 color="#10b981" size={16} />
                  <Text style={styles.statusText}>Team news added</Text>
                </View>
              ) : (
                <View style={styles.statusBadge}>
                  <AlertCircle color="#f59e0b" size={16} />
                  <Text style={styles.statusText}>No team news</Text>
                </View>
              )}

              {fixture.team_news_posted && (
                <View style={[styles.statusBadge, { backgroundColor: '#3b82f620' }]}>
                  <Text style={[styles.statusText, { color: '#3b82f6' }]}>Posted</Text>
                </View>
              )}
            </View>

            <View style={styles.fixtureActions}>
              <TouchableOpacity style={styles.actionButton} onPress={() => selectFixture(fixture)}>
                <Text style={styles.actionButtonText}>
                  {fixture.team_news ? 'Edit News' : 'Add News'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButtonSecondary}
                onPress={() => markAsMajorMatch(fixture.id, !fixture.is_major_match)}
              >
                <Text style={styles.actionButtonSecondaryText}>
                  {fixture.is_major_match ? 'Remove Major' : 'Mark Major'}
                </Text>
              </TouchableOpacity>

              {fixture.team_news_posted && (
                <TouchableOpacity
                  style={styles.actionButtonSecondary}
                  onPress={() => resetPostStatus(fixture.id)}
                >
                  <Text style={styles.actionButtonSecondaryText}>Reset Post</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        {fixtures.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Calendar color="#9ca3af" size={48} />
            <Text style={styles.emptyText}>No upcoming Premier League fixtures in the next 7 days</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#f9fafb',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  description: {
    padding: 16,
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  fixturesList: {
    flex: 1,
    padding: 16,
  },
  fixtureCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  fixtureCardHeader: {
    marginBottom: 12,
  },
  fixtureTeams: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  fixtureTeamsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  majorMatchBadge: {
    backgroundColor: '#ef444420',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  majorMatchText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ef4444',
  },
  fixtureDate: {
    fontSize: 14,
    color: '#6b7280',
  },
  fixtureStatus: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    color: '#6b7280',
  },
  fixtureActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  actionButtonSecondary: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionButtonSecondaryText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  fixtureHeader: {
    padding: 16,
    backgroundColor: '#f9fafb',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  fixtureTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  fixtureTime: {
    fontSize: 14,
    color: '#6b7280',
  },
  inputGroup: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#fff',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
});
