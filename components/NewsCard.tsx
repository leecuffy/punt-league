import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Heart, MessageCircle, Bookmark } from 'lucide-react-native';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

interface NewsCardProps {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  reactionCount: number;
  commentCount: number;
  isBookmarked: boolean;
  onPress: () => void;
  onReaction: () => void;
  onComment: () => void;
  onBookmark: () => void;
  isDarkMode?: boolean;
}

export default function NewsCard({
  id,
  title,
  description,
  imageUrl,
  sourceName,
  publishedAt,
  reactionCount,
  commentCount,
  isBookmarked,
  onPress,
  onReaction,
  onComment,
  onBookmark,
  isDarkMode = false,
}: NewsCardProps) {
  const [liked, setLiked] = useState(false);
  const [localReactionCount, setLocalReactionCount] = useState(reactionCount);

  const handleReaction = async () => {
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

  const styles = getStyles(isDarkMode);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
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
        {description && (
          <Text style={styles.description} numberOfLines={3}>
            {description}
          </Text>
        )}
        <View style={styles.meta}>
          <Text style={styles.source}>{sourceName}</Text>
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
          <TouchableOpacity style={styles.actionButton} onPress={onComment}>
            <MessageCircle size={18} color={styles.actionIcon.color} />
            <Text style={styles.actionText}>{commentCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={onBookmark}>
            <Bookmark size={18} color={styles.actionIcon.color} fill={isBookmarked ? styles.actionIcon.color : 'none'} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const getStyles = (isDarkMode: boolean) => StyleSheet.create({
  card: {
    backgroundColor: isDarkMode ? '#1C1C1E' : '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0.3 : 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  image: {
    width: '100%',
    height: 200,
    backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: isDarkMode ? '#FFFFFF' : '#000000',
    marginBottom: 8,
    lineHeight: 24,
  },
  description: {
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
  source: {
    fontSize: 12,
    fontWeight: '600',
    color: isDarkMode ? '#98989D' : '#8E8E93',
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
