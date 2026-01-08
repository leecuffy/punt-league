import { View, Text, StyleSheet } from 'react-native';
import { Check, X, Clock, Ban } from 'lucide-react-native';

interface LegStatusBadgeProps {
  status: 'pending' | 'won' | 'lost' | 'void';
  size?: number;
  showLabel?: boolean;
}

export default function LegStatusBadge({
  status,
  size = 20,
  showLabel = false,
}: LegStatusBadgeProps) {
  const getStatusConfig = () => {
    switch (status) {
      case 'won':
        return {
          icon: <Check size={size} color="#FFFFFF" strokeWidth={3} />,
          bgColor: '#34C759',
          label: 'Won',
        };
      case 'lost':
        return {
          icon: <X size={size} color="#FFFFFF" strokeWidth={3} />,
          bgColor: '#FF3B30',
          label: 'Lost',
        };
      case 'void':
        return {
          icon: <Ban size={size} color="#FFFFFF" strokeWidth={2} />,
          bgColor: '#8E8E93',
          label: 'Void',
        };
      case 'pending':
      default:
        return {
          icon: <Clock size={size} color="#FFFFFF" strokeWidth={2} />,
          bgColor: '#FF9500',
          label: 'Pending',
        };
    }
  };

  const config = getStatusConfig();

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.badge,
          { backgroundColor: config.bgColor },
          { width: size + 8, height: size + 8 },
        ]}
      >
        {config.icon}
      </View>
      {showLabel && (
        <Text style={[styles.label, { color: config.bgColor }]}>{config.label}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 4,
  },
  badge: {
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
