import { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors } from '../lib/theme';

interface LiveScoreBadgeProps {
  homeScore: number;
  awayScore: number;
  isLive?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export function LiveScoreBadge({ homeScore, awayScore, isLive = true, size = 'medium' }: LiveScoreBadgeProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isLive) return;

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();

    return () => pulse.stop();
  }, [isLive, pulseAnim]);

  const fontSize = size === 'small' ? 12 : size === 'large' ? 18 : 15;
  const dotSize = size === 'small' ? 6 : size === 'large' ? 10 : 8;

  return (
    <View style={[styles.container, isLive && styles.liveContainer]}>
      {isLive && (
        <Animated.View
          style={[
            styles.liveDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        />
      )}
      <Text style={[styles.score, { fontSize }, !isLive && styles.finishedScore]}>
        {homeScore} - {awayScore}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: colors.eventStatus.finishedBackground,
  },
  liveContainer: {
    backgroundColor: colors.eventStatus.liveBackground,
    borderWidth: 1,
    borderColor: colors.eventStatus.liveBorder,
  },
  liveDot: {
    backgroundColor: colors.eventStatus.live,
  },
  score: {
    fontWeight: '700',
    color: colors.white,
  },
  finishedScore: {
    color: colors.eventStatus.finished,
  },
});
