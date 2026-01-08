import { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { ExternalLink } from 'lucide-react-native';

interface Banner {
  id: string;
  title: string;
  description: string;
  type: string;
  background_color: string;
  text_color: string;
  url: string | null;
  button_text: string | null;
  is_affiliate?: boolean;
}

interface BannerCarouselProps {
  banners: Banner[];
  type: 'competition' | 'affiliate';
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH - 32;

export default function BannerCarousel({ banners, type }: BannerCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (banners.length > 1) {
      const rotationInterval = type === 'competition' ? 5000 : 20000;
      const interval = setInterval(() => {
        setActiveIndex((current) => {
          const next = (current + 1) % banners.length;
          scrollViewRef.current?.scrollTo({
            x: next * BANNER_WIDTH,
            animated: true,
          });
          return next;
        });
      }, rotationInterval);

      return () => clearInterval(interval);
    }
  }, [banners.length, type]);

  const handleScroll = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / BANNER_WIDTH);
    setActiveIndex(index);
  };

  if (banners.length === 0) return null;

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        snapToInterval={BANNER_WIDTH}
        decelerationRate="fast"
        contentContainerStyle={styles.scrollContent}
      >
        {banners.map((banner) => (
          <View
            key={banner.id}
            style={[
              styles.bannerItem,
              { backgroundColor: banner.background_color, width: BANNER_WIDTH },
            ]}
          >
            <View style={styles.bannerContent}>
              <View style={styles.bannerTextContainer}>
                <Text style={[styles.bannerTitle, { color: banner.text_color }]}>
                  {banner.title}
                </Text>
                {banner.description && (
                  <Text style={[styles.bannerDescription, { color: banner.text_color }]}>
                    {banner.description}
                  </Text>
                )}
                {banner.is_affiliate && (
                  <Text style={[styles.affiliateNotice, { color: banner.text_color }]}>
                    Affiliate link - We may earn commission
                  </Text>
                )}
              </View>
              {banner.url && (
                <TouchableOpacity
                  style={[
                    styles.bannerButton,
                    { backgroundColor: banner.text_color },
                  ]}
                  onPress={() => Linking.openURL(banner.url!)}
                >
                  <Text
                    style={[
                      styles.bannerButtonText,
                      { color: banner.background_color },
                    ]}
                  >
                    {banner.button_text || 'Learn More'}
                  </Text>
                  <ExternalLink
                    size={14}
                    color={banner.background_color}
                    style={styles.bannerButtonIcon}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      {banners.length > 1 && (
        <View style={styles.pagination}>
          {banners.map((_, index) => (
            <View
              key={index}
              style={[
                styles.paginationDot,
                index === activeIndex && styles.paginationDotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  bannerItem: {
    borderRadius: 12,
    padding: 12,
    marginRight: 0,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerTextContainer: {
    flex: 1,
    gap: 4,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  bannerDescription: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    opacity: 0.9,
  },
  affiliateNotice: {
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 14,
    opacity: 0.75,
    marginTop: 4,
    fontStyle: 'italic',
  },
  bannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  bannerButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  bannerButtonIcon: {
    marginLeft: 2,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  paginationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  paginationDotActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
