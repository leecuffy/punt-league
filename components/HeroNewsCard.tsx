import { View, Text, StyleSheet, TouchableOpacity, ImageBackground } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TrendingUp } from 'lucide-react-native';

interface HeroNewsCardProps {
  title: string;
  description: string;
  imageUrl: string;
  sourceName: string;
  publishedAt: string;
  onPress: () => void;
  isDarkMode?: boolean;
}

export default function HeroNewsCard({
  title,
  description,
  imageUrl,
  sourceName,
  publishedAt,
  onPress,
  isDarkMode = false,
}: HeroNewsCardProps) {
  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const published = new Date(date);
    const seconds = Math.floor((now.getTime() - published.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.95}>
      <ImageBackground
        source={{ uri: imageUrl }}
        style={styles.background}
        imageStyle={styles.backgroundImage}
      >
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.8)']}
          style={styles.gradient}
        >
          <View style={styles.badge}>
            <TrendingUp size={14} color="#FFFFFF" />
            <Text style={styles.badgeText}>FEATURED</Text>
          </View>
          <View style={styles.content}>
            <Text style={styles.title} numberOfLines={3}>
              {title}
            </Text>
            <Text style={styles.description} numberOfLines={2}>
              {description}
            </Text>
            <View style={styles.meta}>
              <Text style={styles.source}>{sourceName}</Text>
              <Text style={styles.dot}>•</Text>
              <Text style={styles.time}>{formatTimeAgo(publishedAt)}</Text>
            </View>
          </View>
        </LinearGradient>
      </ImageBackground>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 400,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  background: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backgroundImage: {
    borderRadius: 16,
  },
  gradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 20,
  },
  badge: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,59,48,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  content: {
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 32,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  description: {
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 21,
    opacity: 0.9,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  source: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    opacity: 0.8,
  },
  dot: {
    fontSize: 13,
    color: '#FFFFFF',
    opacity: 0.5,
    marginHorizontal: 6,
  },
  time: {
    fontSize: 13,
    color: '#FFFFFF',
    opacity: 0.8,
  },
});
