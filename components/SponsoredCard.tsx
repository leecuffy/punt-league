import { View, Text, StyleSheet, TouchableOpacity, Image, Linking } from 'react-native';
import { ExternalLink, Info } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface SponsoredCardProps {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  linkUrl: string;
  sponsorName: string;
  onPress: () => void;
  isDarkMode?: boolean;
}

export default function SponsoredCard({
  id,
  title,
  description,
  imageUrl,
  linkUrl,
  sponsorName,
  onPress,
  isDarkMode = false,
}: SponsoredCardProps) {
  const handlePress = async () => {
    try {
      // Track click
      await supabase.from('sponsored_posts').update({
        click_count: supabase.rpc('increment', { x: 1 })
      }).eq('id', id);

      // Open link
      await Linking.openURL(linkUrl);
      onPress();
    } catch (error) {
      console.error('Error opening sponsored link:', error);
    }
  };

  const styles = getStyles(isDarkMode);

  return (
    <View style={styles.container}>
      <View style={styles.sponsoredLabel}>
        <Info size={12} color={styles.sponsoredText.color} />
        <Text style={styles.sponsoredText}>Sponsored by {sponsorName}</Text>
      </View>
      <TouchableOpacity style={styles.card} onPress={handlePress} activeOpacity={0.9}>
        <Image
          source={{ uri: imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.description} numberOfLines={3}>
            {description}
          </Text>
          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimer}>
              Affiliate Link: We may earn a commission if you sign up or make a purchase through this link, at no extra cost to you.
            </Text>
          </View>
          <View style={styles.footer}>
            <Text style={styles.cta}>Learn More</Text>
            <ExternalLink size={16} color="#007AFF" />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const getStyles = (isDarkMode: boolean) => StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  sponsoredLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  sponsoredText: {
    fontSize: 11,
    fontWeight: '600',
    color: isDarkMode ? '#98989D' : '#8E8E93',
    letterSpacing: 0.3,
  },
  card: {
    backgroundColor: isDarkMode ? '#1C1C1E' : '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: isDarkMode ? '#2C2C2E' : '#E5E5EA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0.3 : 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  image: {
    width: '100%',
    height: 160,
    backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: isDarkMode ? '#FFFFFF' : '#000000',
    marginBottom: 8,
    lineHeight: 23,
  },
  description: {
    fontSize: 14,
    color: isDarkMode ? '#98989D' : '#8E8E93',
    lineHeight: 20,
    marginBottom: 12,
  },
  disclaimerBox: {
    backgroundColor: isDarkMode ? 'rgba(255, 152, 0, 0.1)' : 'rgba(255, 152, 0, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: '#FF9500',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 6,
  },
  disclaimer: {
    fontSize: 11,
    color: isDarkMode ? '#FFB84D' : '#D97706',
    lineHeight: 16,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
  },
  cta: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007AFF',
  },
});
