import { View, Text, StyleSheet } from 'react-native';
import { Lock, PlayCircle, CheckCircle2, XCircle, Clock } from 'lucide-react-native';
import { colors } from '../lib/theme';

type EventStatus = 'live' | 'finished' | 'upcoming' | 'closed' | 'postponed' | 'cancelled';

interface EventStatusIndicatorProps {
  status: EventStatus;
  size?: 'small' | 'medium';
}

export function EventStatusIndicator({ status, size = 'medium' }: EventStatusIndicatorProps) {
  const getStatusConfig = () => {
    switch (status) {
      case 'live':
        return {
          label: 'LIVE',
          icon: PlayCircle,
          color: colors.eventStatus.live,
          backgroundColor: colors.eventStatus.liveBackground,
          borderColor: colors.eventStatus.liveBorder,
        };
      case 'finished':
        return {
          label: 'FINISHED',
          icon: CheckCircle2,
          color: colors.eventStatus.finished,
          backgroundColor: colors.eventStatus.finishedBackground,
          borderColor: colors.eventStatus.finished,
        };
      case 'closed':
        return {
          label: 'CLOSED',
          icon: Lock,
          color: colors.eventStatus.closed,
          backgroundColor: colors.eventStatus.disabledBackground,
          borderColor: colors.eventStatus.closed,
        };
      case 'postponed':
        return {
          label: 'POSTPONED',
          icon: Clock,
          color: colors.warning,
          backgroundColor: '#3A2F1A',
          borderColor: colors.warning,
        };
      case 'cancelled':
        return {
          label: 'CANCELLED',
          icon: XCircle,
          color: colors.error,
          backgroundColor: '#3A1A1A',
          borderColor: colors.error,
        };
      default:
        return {
          label: 'UPCOMING',
          icon: Clock,
          color: colors.info,
          backgroundColor: '#1A2A3A',
          borderColor: colors.info,
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;
  const iconSize = size === 'small' ? 12 : 16;
  const fontSize = size === 'small' ? 10 : 12;
  const padding = size === 'small' ? 4 : 6;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: config.backgroundColor,
          borderColor: config.borderColor,
          paddingHorizontal: padding + 4,
          paddingVertical: padding,
        },
      ]}
    >
      <Icon size={iconSize} color={config.color} />
      <Text style={[styles.label, { fontSize, color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 4,
    borderWidth: 1,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
