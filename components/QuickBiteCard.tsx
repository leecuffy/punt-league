import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Zap, Heart } from 'lucide-react-native';
import { useState } from 'react';

interface QuickBiteCardProps {
  content: string;
  reactionCount: number;
  createdAt: string;
  onPress?: () => void;
  onReaction: () => void;
  isDarkMode?: boolean;
}

export default function QuickBiteCard({
  content,
  reactionCount,
  createdAt,
  onPress,
  onReaction,
  isDarkMode = false,
}: QuickBiteCardProps) {
  const [liked, setLiked] = useState(false);
  const [localReactionCount, setLocalReactionCount] = useState(reactionCount);

  const handleReaction = () => {
    setLiked(!liked);
    setLocalReactionCount(liked ? localReactionCount - 1 : localReactionCount + 1);
    onReaction();
  };

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const created = new Date(date);
    const seconds = Math.floor((now.getTime() - created.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
    return `${Math.floor(seconds / 86400)}d`;
  };

  const styles = getStyles(isDarkMode);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <View style={styles.header}>
        <View style={styles.badge}>
          <Zap size={12} color="#FFD700" fill="#FFD700" />
          <Text style={styles.badgeText}>Quick Bite</Text>
        </View>
        <Text style={styles.time}>{formatTimeAgo(createdAt)}</Text>
      </View>
      <Text style={styles.content}>{content}</Text>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.reactionButton} onPress={handleReaction}>
          <Heart
            size={16}
            color={liked ? '#FF3B30' : styles.reactionIcon.color}
            fill={liked ? '#FF3B30' : 'none'}
          />
          <Text style={[styles.reactionText, liked && styles.reactionTextActive]}>
            {localReactionCount}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const getStyles = (isDarkMode: boolean) => StyleSheet.create({
  card: {
    backgroundColor: isDarkMode ? '#1C1C1E' : '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FFD700',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: isDarkMode ? 0.3 : 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: isDarkMode ? '#FFD700' : '#DAA520',
    letterSpacing: 0.3,
  },
  time: {
    fontSize: 11,
    color: isDarkMode ? '#98989D' : '#8E8E93',
    fontWeight: '500',
  },
  content: {
    fontSize: 14,
    lineHeight: 20,
    color: isDarkMode ? '#FFFFFF' : '#000000',
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reactionIcon: {
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  reactionText: {
    fontSize: 12,
    fontWeight: '600',
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  reactionTextActive: {
    color: '#FF3B30',
  },
});
