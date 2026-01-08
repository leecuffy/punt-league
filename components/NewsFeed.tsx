import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import HeroNewsCard from './HeroNewsCard';
import NewsCard from './NewsCard';
import InsightCard from './InsightCard';
import QuickBiteCard from './QuickBiteCard';
import SponsoredCard from './SponsoredCard';
import CategoryChipBar from './CategoryChipBar';

interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

interface NewsArticle {
  id: string;
  title: string;
  description: string;
  image_url?: string;
  source_name: string;
  source_url: string;
  published_at: string;
  is_hero: boolean;
  reaction_count: number;
  comment_count: number;
  category_id: string;
}

interface Insight {
  id: string;
  title: string;
  content: string;
  image_url?: string;
  published_at: string;
  reaction_count: number;
  is_featured: boolean;
}

interface QuickBite {
  id: string;
  content: string;
  reaction_count: number;
  created_at: string;
}

interface SponsoredPost {
  id: string;
  title: string;
  description: string;
  image_url: string;
  link_url: string;
  sponsor_name: string;
}

interface NewsFeedProps {
  isDarkMode?: boolean;
}

export default function NewsFeed({ isDarkMode = false }: NewsFeedProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [heroArticle, setHeroArticle] = useState<NewsArticle | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [quickBites, setQuickBites] = useState<QuickBite[]>([]);
  const [sponsoredPosts, setSponsoredPosts] = useState<SponsoredPost[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const PAGE_SIZE = 10;
  const AD_FREQUENCY = 5;

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedCategory) {
      loadFeedData();
    }
  }, [selectedCategory, page]);

  const loadInitialData = async () => {
    try {
      const [categoriesResult, bookmarksResult] = await Promise.all([
        supabase.from('news_categories').select('*').eq('is_active', true).order('sort_order'),
        loadBookmarks(),
      ]);

      if (categoriesResult.data) {
        setCategories(categoriesResult.data);
      }

      await loadFeedData();
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBookmarks = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('news_bookmarks')
        .select('content_id')
        .eq('user_id', user.id);

      if (data) {
        setBookmarkedIds(new Set(data.map(b => b.content_id)));
      }
    } catch (error) {
      console.error('Error loading bookmarks:', error);
    }
  };

  const loadFeedData = async () => {
    try {
      const categoryFilter = selectedCategory !== 'all' ? selectedCategory : null;

      let articlesQuery = supabase
        .from('news_articles')
        .select('*')
        .eq('is_hero', false);

      if (categoryFilter) {
        articlesQuery = articlesQuery.eq('category_id', categoryFilter);
      }

      let insightsQuery = supabase
        .from('news_insights')
        .select('*');

      if (categoryFilter) {
        insightsQuery = insightsQuery.eq('category_id', categoryFilter);
      }

      let quickBitesQuery = supabase
        .from('quick_bites')
        .select('*');

      if (categoryFilter) {
        quickBitesQuery = quickBitesQuery.eq('category_id', categoryFilter);
      }

      const [heroResult, articlesResult, insightsResult, quickBitesResult, sponsoredResult] =
        await Promise.all([
          page === 1
            ? supabase
                .from('news_articles')
                .select('*')
                .eq('is_hero', true)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          articlesQuery
            .order('published_at', { ascending: false })
            .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
          insightsQuery
            .order('published_at', { ascending: false })
            .limit(3),
          page === 1
            ? quickBitesQuery
                .order('created_at', { ascending: false })
                .limit(5)
            : Promise.resolve({ data: [] }),
          page === 1
            ? supabase
                .from('sponsored_posts')
                .select('*')
                .eq('is_active', true)
                .gte('end_date', new Date().toISOString())
                .lte('start_date', new Date().toISOString())
                .limit(3)
            : Promise.resolve({ data: [] }),
        ]);

      if (page === 1) {
        setHeroArticle(heroResult.data || null);
        setQuickBites(quickBitesResult.data || []);
        setSponsoredPosts(sponsoredResult.data || []);
        setInsights(insightsResult.data || []);
        setArticles(articlesResult.data || []);
      } else {
        setArticles(prev => [...prev, ...(articlesResult.data || [])]);
      }

      setHasMore((articlesResult.data || []).length === PAGE_SIZE);
    } catch (error) {
      console.error('Error loading feed data:', error);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(1);
    await loadFeedData();
    setRefreshing(false);
  }, [selectedCategory]);

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1);
    }
  };

  const handleReaction = async (contentType: string, contentId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Login Required', 'Please log in to react to posts');
        return;
      }

      const { data: existing } = await supabase
        .from('news_reactions')
        .select('id')
        .eq('user_id', user.id)
        .eq('content_type', contentType)
        .eq('content_id', contentId)
        .maybeSingle();

      if (existing) {
        await supabase.from('news_reactions').delete().eq('id', existing.id);
      } else {
        await supabase.from('news_reactions').insert({
          user_id: user.id,
          content_type: contentType,
          content_id: contentId,
          reaction_type: 'like',
        });
      }
    } catch (error) {
      console.error('Error handling reaction:', error);
    }
  };

  const handleBookmark = async (contentType: string, contentId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Login Required', 'Please log in to bookmark posts');
        return;
      }

      const isBookmarked = bookmarkedIds.has(contentId);

      if (isBookmarked) {
        await supabase
          .from('news_bookmarks')
          .delete()
          .eq('user_id', user.id)
          .eq('content_id', contentId);
        setBookmarkedIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(contentId);
          return newSet;
        });
      } else {
        await supabase.from('news_bookmarks').insert({
          user_id: user.id,
          content_type: contentType,
          content_id: contentId,
        });
        setBookmarkedIds(prev => new Set(prev).add(contentId));
      }
    } catch (error) {
      console.error('Error handling bookmark:', error);
    }
  };

  const trackImpression = async (contentType: string, contentId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const sessionId = Math.random().toString(36).substring(7);

      await supabase.from('news_impressions').insert({
        user_id: user?.id || null,
        content_type: contentType,
        content_id: contentId,
        session_id: sessionId,
      });
    } catch (error) {
      console.error('Error tracking impression:', error);
    }
  };

  const openArticle = async (id: string) => {
    await trackImpression('article', id);
    router.push(`/news-detail?id=${id}`);
  };

  const renderFeedItems = () => {
    const items = [];
    let articleIndex = 0;
    let sponsoredIndex = 0;

    if (page === 1 && heroArticle) {
      items.push(
        <HeroNewsCard
          key={`hero-${heroArticle.id}`}
          title={heroArticle.title}
          description={heroArticle.description || ''}
          imageUrl={heroArticle.image_url || ''}
          sourceName={heroArticle.source_name}
          publishedAt={heroArticle.published_at}
          onPress={() => openArticle(heroArticle.id)}
          isDarkMode={isDarkMode}
        />
      );
    }

    if (page === 1 && quickBites.length > 0) {
      quickBites.forEach((bite) => {
        items.push(
          <QuickBiteCard
            key={`bite-${bite.id}`}
            content={bite.content}
            reactionCount={bite.reaction_count}
            createdAt={bite.created_at}
            onReaction={() => handleReaction('quick_bite', bite.id)}
            isDarkMode={isDarkMode}
          />
        );
      });
    }

    articles.forEach((article, index) => {
      items.push(
        <NewsCard
          key={`article-${article.id}`}
          id={article.id}
          title={article.title}
          description={article.description || ''}
          imageUrl={article.image_url}
          sourceName={article.source_name}
          sourceUrl={article.source_url}
          publishedAt={article.published_at}
          reactionCount={article.reaction_count}
          commentCount={article.comment_count}
          isBookmarked={bookmarkedIds.has(article.id)}
          onPress={() => openArticle(article.id)}
          onReaction={() => handleReaction('article', article.id)}
          onComment={() => openArticle(article.id)}
          onBookmark={() => handleBookmark('article', article.id)}
          isDarkMode={isDarkMode}
        />
      );

      if ((index + 1) % 3 === 0 && insights[Math.floor(index / 3)]) {
        const insight = insights[Math.floor(index / 3)];
        items.push(
          <InsightCard
            key={`insight-${insight.id}`}
            title={insight.title}
            content={insight.content}
            imageUrl={insight.image_url}
            publishedAt={insight.published_at}
            reactionCount={insight.reaction_count}
            isFeatured={insight.is_featured}
            onPress={() => trackImpression('insight', insight.id)}
            onReaction={() => handleReaction('insight', insight.id)}
            isDarkMode={isDarkMode}
          />
        );
      }

      if ((index + 1) % AD_FREQUENCY === 0 && sponsoredPosts[sponsoredIndex]) {
        const sponsored = sponsoredPosts[sponsoredIndex];
        items.push(
          <SponsoredCard
            key={`sponsored-${sponsored.id}`}
            id={sponsored.id}
            title={sponsored.title}
            description={sponsored.description}
            imageUrl={sponsored.image_url}
            linkUrl={sponsored.link_url}
            sponsorName={sponsored.sponsor_name}
            onPress={() => trackImpression('sponsored', sponsored.id)}
            isDarkMode={isDarkMode}
          />
        );
        sponsoredIndex++;
      }
    });

    return items;
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, isDarkMode && styles.containerDark]}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={[styles.container, isDarkMode && styles.containerDark]}>
      <CategoryChipBar
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        isDarkMode={isDarkMode}
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={isDarkMode ? '#FFFFFF' : '#000000'}
          />
        }
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          const paddingToBottom = 20;
          if (
            layoutMeasurement.height + contentOffset.y >=
            contentSize.height - paddingToBottom
          ) {
            handleLoadMore();
          }
        }}
        scrollEventThrottle={400}
      >
        {renderFeedItems()}
        {loading && page > 1 && (
          <ActivityIndicator size="small" color="#007AFF" style={styles.loadingMore} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  containerDark: {
    backgroundColor: '#000000',
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  loadingMore: {
    marginVertical: 20,
  },
});
