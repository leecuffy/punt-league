import { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { supabase } from '@/lib/supabase';
import LegStatusBadge from './LegStatusBadge';
import { LiveScoreBadge } from './LiveScoreBadge';

interface AccumulatorLeg {
  id: string;
  sport_type: 'soccer' | 'racing';
  fixture_id?: number;
  race_id?: string;
  market_type: string;
  selection: string;
  odds: number;
  locked_odds: number;
  status: 'pending' | 'won' | 'lost' | 'void';
  event_name: string;
  settled_at?: string;
}

interface AccumulatorLegCardProps {
  leg: AccumulatorLeg;
  showLiveScore?: boolean;
}

export default function AccumulatorLegCard({ leg, showLiveScore = true }: AccumulatorLegCardProps) {
  const [liveScore, setLiveScore] = useState<any>(null);
  const [eventStatus, setEventStatus] = useState<string>('');
  const [legStatus, setLegStatus] = useState<'pending' | 'won' | 'lost' | 'void'>(leg.status);
  const [settledAt, setSettledAt] = useState<string | undefined>(leg.settled_at);

  useEffect(() => {
    if (leg.sport_type === 'soccer' && leg.fixture_id && showLiveScore) {
      fetchLiveScore();

      const channel = supabase
        .channel(`fixture:${leg.fixture_id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'soccer_fixtures',
            filter: `id=eq.${leg.fixture_id}`,
          },
          (payload) => {
            const newData = payload.new as any;
            setLiveScore({
              home_score: newData.home_score,
              away_score: newData.away_score,
            });
            setEventStatus(newData.status);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [leg.fixture_id, leg.sport_type]);

  useEffect(() => {
    const channel = supabase
      .channel(`accumulator-leg:${leg.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'accumulator_legs',
          filter: `id=eq.${leg.id}`,
        },
        (payload) => {
          const newData = payload.new as any;
          setLegStatus(newData.status);
          setSettledAt(newData.settled_at);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [leg.id]);

  async function fetchLiveScore() {
    if (leg.sport_type === 'soccer' && leg.fixture_id) {
      const { data } = await supabase
        .from('soccer_fixtures')
        .select('home_score, away_score, status')
        .eq('id', leg.fixture_id)
        .maybeSingle();

      if (data) {
        setLiveScore({
          home_score: data.home_score,
          away_score: data.away_score,
        });
        setEventStatus(data.status);
      }
    }
  }

  const isLive = eventStatus === 'live';
  const isFinished = eventStatus === 'finished';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.eventInfo}>
          <Text style={styles.eventName} numberOfLines={2}>
            {leg.event_name}
          </Text>
          <View style={styles.selectionRow}>
            <Text style={styles.marketType}>{leg.market_type}</Text>
            <Text style={styles.separator}>•</Text>
            <Text style={styles.selection}>{leg.selection}</Text>
          </View>
        </View>
        <LegStatusBadge status={legStatus} size={24} />
      </View>

      <View style={styles.footer}>
        <View style={styles.oddsContainer}>
          <Text style={styles.oddsLabel}>Odds:</Text>
          <Text style={styles.oddsValue}>{leg.locked_odds.toFixed(2)}</Text>
        </View>

        {showLiveScore && liveScore && (
          <LiveScoreBadge
            homeScore={liveScore.home_score}
            awayScore={liveScore.away_score}
            isLive={isLive}
          />
        )}

        {legStatus !== 'pending' && settledAt && (
          <Text style={styles.settledTime}>
            Settled {new Date(settledAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        )}
      </View>

      {legStatus === 'void' && (
        <View style={styles.voidBanner}>
          <Text style={styles.voidText}>This selection was voided</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F9F9FB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    marginHorizontal: 8,
    borderWidth: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  eventInfo: {
    flex: 1,
    marginRight: 8,
  },
  eventName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  selectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  marketType: {
    fontSize: 13,
    color: '#8E8E93',
    fontWeight: '500',
  },
  separator: {
    fontSize: 13,
    color: '#8E8E93',
    marginHorizontal: 6,
  },
  selection: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  oddsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  oddsLabel: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '600',
  },
  oddsValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#007AFF',
    letterSpacing: -0.3,
  },
  settledTime: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  voidBanner: {
    backgroundColor: '#F2F2F7',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  voidText: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
    fontWeight: '500',
  },
});
