import { View, Text, StyleSheet } from 'react-native';
import { Medal, Trophy } from 'lucide-react-native';
import { colors } from '../lib/theme';

interface RaceFinishingPositionProps {
  position: number;
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
}

export function RaceFinishingPosition({ position, size = 'medium', showLabel = true }: RaceFinishingPositionProps) {
  const getPositionConfig = () => {
    switch (position) {
      case 1:
        return {
          color: colors.medals.gold,
          icon: Trophy,
          label: '1st',
          backgroundColor: '#3A3420',
        };
      case 2:
        return {
          color: colors.medals.silver,
          icon: Medal,
          label: '2nd',
          backgroundColor: '#3A3A3A',
        };
      case 3:
        return {
          color: colors.medals.bronze,
          icon: Medal,
          label: '3rd',
          backgroundColor: '#3A2820',
        };
      default:
        return {
          color: colors.gray[400],
          icon: null,
          label: `${position}${getOrdinalSuffix(position)}`,
          backgroundColor: colors.darkSurface,
        };
    }
  };

  const config = getPositionConfig();
  const Icon = config.icon;
  const iconSize = size === 'small' ? 14 : size === 'large' ? 24 : 18;
  const fontSize = size === 'small' ? 11 : size === 'large' ? 16 : 13;
  const padding = size === 'small' ? 4 : size === 'large' ? 10 : 6;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: config.backgroundColor,
          paddingHorizontal: padding + 2,
          paddingVertical: padding,
        },
      ]}
    >
      {Icon && <Icon size={iconSize} color={config.color} />}
      {showLabel && (
        <Text style={[styles.label, { fontSize, color: config.color }]}>{config.label}</Text>
      )}
    </View>
  );
}

function getOrdinalSuffix(num: number): string {
  const j = num % 10;
  const k = num % 100;

  if (j === 1 && k !== 11) {
    return 'st';
  }
  if (j === 2 && k !== 12) {
    return 'nd';
  }
  if (j === 3 && k !== 13) {
    return 'rd';
  }
  return 'th';
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 6,
  },
  label: {
    fontWeight: '700',
  },
});
