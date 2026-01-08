import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Lightbulb, Heart, MessageCircle, Share2 } from 'lucide-react-native';
import { useState } from 'react';

interface InsightCardProps {
  title: string;
  content: string;
  imageUrl?: string;
  authorName?: string;
  publishedAt: string;
  reactionCount: number;
  isFeatured: boolean;
  onPress: () => void;
  onReaction: () => void;
  isDarkMode?: boolean;
}

export default function InsightCard({
  title,
  content,
  imageUrl,
  authorName,
  publishedAt,
  reactionCount,
  isFeatured,
  onPress,
  onReaction,
  isDarkMode = false,
}: InsightCardProps) {
  const [liked, setLiked] = useState(false);
  const [localReactionCount, setLocalReactionCount] = useState(reactionCount);

  const handleReaction = () => {
    setLiked(!liked);
    setLocalReactionCount(liked ? localReactionCount - 1 : localReactionCount + 1);
    onReaction();
  };

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const published = new Date(date);
    const seconds = Math.floor((now.getTime() - published.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  const styles = getStyles(isDarkMode, isFeatured);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Lightbulb size={14} color={isFeatured ? '#FFD700' : '#007AFF'} fill={isFeatured ? '#FFD700' : 'none'} />
          <Text style={styles.badgeText}>LeaguePunt Insight</Text>
        </View>
      </View>
      {imageUrl && (
        <Image
          source={{ uri: imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />
      )}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.contentText} numberOfLines={4}>
          {content}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.author}>{authorName || 'LeaguePunt Team'}</Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.time}>{formatTimeAgo(publishedAt)}</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionButton} onPress={handleReaction}>
            <Heart size={18} color={liked ? '#FF3B30' : styles.actionIcon.color} fill={liked ? '#FF3B30' : 'none'} />
            <Text style={[styles.actionText, liked && styles.actionTextActive]}>
              {localReactionCount}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <MessageCircle size={18} color={styles.actionIcon.color} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Share2 size={18} color={styles.actionIcon.color} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const getStyles = (isDarkMode: boolean, isFeatured: boolean) => StyleSheet.create({
  card: {
    backgroundColor: isDarkMode ? '#1C1C1E' : '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: isFeatured ? 2 : 0,
    borderColor: isFeatured ? '#FFD700' : 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0.3 : 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDarkMode ? '#007AFF' : '#007AFF',
    letterSpacing: 0.3,
  },
  image: {
    width: '100%',
    height: 180,
    backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: isDarkMode ? '#FFFFFF' : '#000000',
    marginBottom: 8,
    lineHeight: 26,
  },
  contentText: {
    fontSize: 14,
    color: isDarkMode ? '#98989D' : '#8E8E93',
    lineHeight: 20,
    marginBottom: 12,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  author: {
    fontSize: 12,
    fontWeight: '600',
    color: isDarkMode ? '#007AFF' : '#007AFF',
  },
  dot: {
    fontSize: 12,
    color: isDarkMode ? '#48484A' : '#C7C7CC',
    marginHorizontal: 6,
  },
  time: {
    fontSize: 12,
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIcon: {
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: isDarkMode ? '#98989D' : '#8E8E93',
  },
  actionTextActive: {
    color: '#FF3B30',
  },
});
