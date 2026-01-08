import { View, Text, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import { TrendingUp } from 'lucide-react-native';
import { formatFractionalOdds } from '../lib/oddsConverter';

interface Odds {
  id: string;
  bookmaker_id: string;
  market_type: string;
  selection: string;
  odds_value: number;
  bookmaker: {
    name: string;
  };
}

interface EventCardProps {
  event: {
    id: string;
    event_type: string;
    home_team?: string;
    away_team?: string;
    event_name: string;
    start_time: string;
    status: string;
    league?: string;
    venue?: string;
    sport: {
      name: string;
      icon: string;
    };
  };
  odds: Odds[];
  onBetPress: (eventId: string, odds: Odds) => void;
}

export default function EventCard({ event, odds, onBetPress }: EventCardProps) {
  const startTime = new Date(event.start_time);
  const timeUntil = getTimeUntil(startTime);
  const isLive = event.status === 'live';

  // Get best odds for soccer markets
  const getOdds = (marketType: string, selection: string) => {
    const filtered = odds.filter(o => o.market_type === marketType && o.selection === selection);
    return filtered.length > 0 ? Math.max(...filtered.map(o => o.odds_value)) : null;
  };

  const isSoccer = event.sport.name.toLowerCase().includes('football') || event.sport.name.toLowerCase().includes('soccer');

  // Soccer markets
  const homeWin = getOdds('match_winner', 'home');
  const draw = getOdds('match_winner', 'draw');
  const awayWin = getOdds('match_winner', 'away');
  const over25 = getOdds('over_under_2.5', 'over');
  const under25 = getOdds('over_under_2.5', 'under');
  const bttsYes = getOdds('both_teams_score', 'yes');
  const bttsNo = getOdds('both_teams_score', 'no');

  // Racing markets
  const homeOdds = odds.filter(o => o.market_type === 'moneyline' && o.selection === 'home');
  const awayOdds = odds.filter(o => o.market_type === 'moneyline' && o.selection === 'away');
  const bestHomeOdds = homeOdds.length > 0 ? Math.max(...homeOdds.map(o => o.odds_value)) : null;
  const bestAwayOdds = awayOdds.length > 0 ? Math.max(...awayOdds.map(o => o.odds_value)) : null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.sportInfo}>
          <Text style={styles.sportIcon}>{event.sport.icon}</Text>
          <Text style={styles.league}>{event.league || event.sport.name}</Text>
        </View>
        <View style={styles.timeContainer}>
          {isLive ? (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          ) : (
            <Text style={styles.time}>{timeUntil}</Text>
          )}
        </View>
      </View>

      {event.event_type === 'race' ? (
        <View style={styles.raceInfo}>
          <Text style={styles.raceName}>{event.event_name}</Text>
          <Text style={styles.venue}>{event.venue}</Text>
        </View>
      ) : isSoccer ? (
        <View style={styles.soccerContainer}>
          <View style={styles.teamsMatchup}>
            <View style={styles.teamWithOdds}>
              <Text style={styles.teamNameLarge}>{event.home_team}</Text>
              {homeWin && (
                <TouchableOpacity
                  style={styles.inlineOddsButton}
                  onPress={() => {
                    const odd = odds.find(o => o.market_type === 'match_winner' && o.selection === 'home');
                    if (odd) onBetPress(event.id, odd);
                  }}
                >
                  <Text style={styles.inlineOddsValue}>{formatFractionalOdds(homeWin)}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.vsContainer}>
              <Text style={styles.vs}>VS</Text>
              {draw && (
                <TouchableOpacity
                  style={styles.drawOddsButton}
                  onPress={() => {
                    const odd = odds.find(o => o.market_type === 'match_winner' && o.selection === 'draw');
                    if (odd) onBetPress(event.id, odd);
                  }}
                >
                  <Text style={styles.drawLabel}>Draw</Text>
                  <Text style={styles.drawOddsValue}>{formatFractionalOdds(draw)}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.teamWithOdds}>
              <Text style={styles.teamNameLarge}>{event.away_team}</Text>
              {awayWin && (
                <TouchableOpacity
                  style={styles.inlineOddsButton}
                  onPress={() => {
                    const odd = odds.find(o => o.market_type === 'match_winner' && o.selection === 'away');
                    if (odd) onBetPress(event.id, odd);
                  }}
                >
                  <Text style={styles.inlineOddsValue}>{formatFractionalOdds(awayWin)}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Over/Under 2.5 Market */}
          {(over25 || under25) && (
            <View style={styles.marketSection}>
              <Text style={styles.marketLabel}>Over/Under 2.5 Goals</Text>
              <View style={styles.oddsRow}>
                {over25 && (
                  <TouchableOpacity
                    style={styles.oddsButton}
                    onPress={() => {
                      const odd = odds.find(o => o.market_type === 'over_under_2.5' && o.selection === 'over');
                      if (odd) onBetPress(event.id, odd);
                    }}
                  >
                    <Text style={styles.selectionLabel}>Over 2.5</Text>
                    <Text style={styles.oddsValue}>{formatFractionalOdds(over25)}</Text>
                  </TouchableOpacity>
                )}
                {under25 && (
                  <TouchableOpacity
                    style={styles.oddsButton}
                    onPress={() => {
                      const odd = odds.find(o => o.market_type === 'over_under_2.5' && o.selection === 'under');
                      if (odd) onBetPress(event.id, odd);
                    }}
                  >
                    <Text style={styles.selectionLabel}>Under 2.5</Text>
                    <Text style={styles.oddsValue}>{formatFractionalOdds(under25)}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* BTTS Market */}
          {(bttsYes || bttsNo) && (
            <View style={styles.marketSection}>
              <Text style={styles.marketLabel}>Both Teams to Score</Text>
              <View style={styles.oddsRow}>
                {bttsYes && (
                  <TouchableOpacity
                    style={styles.oddsButton}
                    onPress={() => {
                      const odd = odds.find(o => o.market_type === 'both_teams_score' && o.selection === 'yes');
                      if (odd) onBetPress(event.id, odd);
                    }}
                  >
                    <Text style={styles.selectionLabel}>Yes</Text>
                    <Text style={styles.oddsValue}>{formatFractionalOdds(bttsYes)}</Text>
                  </TouchableOpacity>
                )}
                {bttsNo && (
                  <TouchableOpacity
                    style={styles.oddsButton}
                    onPress={() => {
                      const odd = odds.find(o => o.market_type === 'both_teams_score' && o.selection === 'no');
                      if (odd) onBetPress(event.id, odd);
                    }}
                  >
                    <Text style={styles.selectionLabel}>No</Text>
                    <Text style={styles.oddsValue}>{formatFractionalOdds(bttsNo)}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.matchup}>
          <View style={styles.teamContainer}>
            <Text style={styles.teamName}>{event.home_team}</Text>
            {bestHomeOdds && (
              <TouchableOpacity
                style={styles.oddButton}
                onPress={() => {
                  const homeOdd = homeOdds.find(o => o.odds_value === bestHomeOdds);
                  if (homeOdd) onBetPress(event.id, homeOdd);
                }}
              >
                <Text style={styles.oddValue}>{formatFractionalOdds(bestHomeOdds)}</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.vs}>VS</Text>

          <View style={styles.teamContainer}>
            <Text style={styles.teamName}>{event.away_team}</Text>
            {bestAwayOdds && (
              <TouchableOpacity
                style={styles.oddButton}
                onPress={() => {
                  const awayOdd = awayOdds.find(o => o.odds_value === bestAwayOdds);
                  if (awayOdd) onBetPress(event.id, awayOdd);
                }}
              >
                <Text style={styles.oddValue}>{formatFractionalOdds(bestAwayOdds)}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.bookmakerCount}>{odds.length > 0 ? `${getUniqueBookmakers(odds)} bookmakers` : 'No odds available'}</Text>
        <Pressable style={styles.compareButton}>
          <TrendingUp size={14} color="#007AFF" />
          <Text style={styles.compareText}>Compare All Odds</Text>
        </Pressable>
      </View>
    </View>
  );
}

function getTimeUntil(date: Date): string {
  const now = new Date();
  const diff = date.getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (hours < 1) {
    return `${minutes}m`;
  } else if (hours < 24) {
    return `${hours}h ${minutes}m`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

function getUniqueBookmakers(odds: Odds[]): number {
  return new Set(odds.map(o => o.bookmaker_id)).size;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sportInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sportIcon: {
    fontSize: 24,
  },
  league: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  time: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF3B30',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  liveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
  },
  matchup: {
    gap: 16,
  },
  teamContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  oddButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  oddValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  vs: {
    fontSize: 13,
    color: '#999',
    fontWeight: '700',
    textAlign: 'center',
  },
  raceInfo: {
    gap: 6,
  },
  raceName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  venue: {
    fontSize: 14,
    color: '#666',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  bookmakerCount: {
    fontSize: 12,
    color: '#666',
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compareText: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  soccerContainer: {
    gap: 16,
  },
  teamsMatchup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  teamWithOdds: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  teamNameLarge: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000',
    textAlign: 'center',
  },
  inlineOddsButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  inlineOddsValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  vsContainer: {
    alignItems: 'center',
    gap: 6,
  },
  drawOddsButton: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    gap: 2,
  },
  drawLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
  },
  drawOddsValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#007AFF',
  },
  marketSection: {
    gap: 8,
  },
  marketLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  oddsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  oddsButton: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  selectionLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
  },
  oddsValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007AFF',
  },
});
