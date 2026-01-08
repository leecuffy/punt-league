import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Heart, Bookmark } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import CommentsList from '@/components/CommentsList';

interface NewsArticle {
  id: string;
  title: string;
  description: string;
  content: string;
  image_url?: string;
  source_name: string;
  published_at: string;
  reaction_count: number;
}

export default function NewsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [article, setArticle] = useState<NewsArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [localReactionCount, setLocalReactionCount] = useState(0);
  const [localCommentCount, setLocalCommentCount] = useState(0);

  useEffect(() => {
    loadArticle();
    checkUserInteractions();
  }, [id]);

  const loadArticle = async () => {
    try {
      const { data, error } = await supabase
        .from('news_articles')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      if (data) {
        setArticle(data);
        setLocalReactionCount(data.reaction_count || 0);
        setLocalCommentCount(data.comment_count || 0);
      }
    } catch (error) {
      console.error('Error loading article:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkUserInteractions = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [reactionResult, bookmarkResult] = await Promise.all([
        supabase
          .from('news_reactions')
          .select('id')
          .eq('user_id', user.id)
          .eq('content_type', 'article')
          .eq('content_id', id)
          .maybeSingle(),
        supabase
          .from('news_bookmarks')
          .select('id')
          .eq('user_id', user.id)
          .eq('content_id', id)
          .maybeSingle(),
      ]);

      setLiked(!!reactionResult.data);
      setBookmarked(!!bookmarkResult.data);
    } catch (error) {
      console.error('Error checking interactions:', error);
    }
  };

  const handleReaction = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (liked) {
        await supabase
          .from('news_reactions')
          .delete()
          .eq('user_id', user.id)
          .eq('content_type', 'article')
          .eq('content_id', id);
        setLocalReactionCount(prev => prev - 1);
      } else {
        await supabase.from('news_reactions').insert({
          user_id: user.id,
          content_type: 'article',
          content_id: id,
          reaction_type: 'like',
        });
        setLocalReactionCount(prev => prev + 1);
      }
      setLiked(!liked);
    } catch (error) {
      console.error('Error handling reaction:', error);
    }
  };

  const handleBookmark = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (bookmarked) {
        await supabase
          .from('news_bookmarks')
          .delete()
          .eq('user_id', user.id)
          .eq('content_id', id);
      } else {
        await supabase.from('news_bookmarks').insert({
          user_id: user.id,
          content_type: 'article',
          content_id: id,
        });
      }
      setBookmarked(!bookmarked);
    } catch (error) {
      console.error('Error handling bookmark:', error);
    }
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

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!article) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>Article not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.headerButton} onPress={() => router.back()}>
          <ArrowLeft size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton} onPress={handleBookmark}>
            <Bookmark
              size={22}
              color={colors.text.primary}
              fill={bookmarked ? colors.text.primary : 'none'}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Article Image */}
        {article.image_url && (
          <Image source={{ uri: article.image_url }} style={styles.image} resizeMode="cover" />
        )}

        {/* Article Header */}
        <View style={styles.articleHeader}>
          <Text style={styles.title}>{article.title}</Text>
          <View style={styles.meta}>
            <Text style={styles.source}>{article.source_name}</Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.time}>{formatTimeAgo(article.published_at)}</Text>
          </View>
        </View>

        {/* Article Description */}
        {article.description && (
          <Text style={styles.description}>{article.description}</Text>
        )}

        {/* Article Content */}
        <Text style={styles.articleContent}>{article.content}</Text>

        {/* Reactions Bar */}
        <View style={styles.reactionsBar}>
          <TouchableOpacity style={styles.reactionButton} onPress={handleReaction}>
            <Heart
              size={24}
              color={liked ? '#FF3B30' : colors.text.secondary}
              fill={liked ? '#FF3B30' : 'none'}
            />
            <Text style={[styles.reactionText, liked && styles.reactionTextActive]}>
              {localReactionCount}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Comments Section */}
        <View style={styles.commentsSection}>
          <CommentsList
            contentType="article"
            contentId={id}
            onCommentCountChange={setLocalCommentCount}
            isDarkMode={true}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.darkBg,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: colors.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  headerButton: {
    padding: 8,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
  },
  image: {
    width: '100%',
    height: 250,
    backgroundColor: '#2C2C2E',
  },
  articleHeader: {
    padding: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text.primary,
    lineHeight: 36,
    marginBottom: 12,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  source: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  dot: {
    fontSize: 14,
    color: colors.border.dark,
    marginHorizontal: 8,
  },
  time: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  description: {
    fontSize: 18,
    fontWeight: '500',
    color: colors.text.secondary,
    lineHeight: 26,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  articleContent: {
    fontSize: 16,
    color: colors.text.primary,
    lineHeight: 26,
    paddingHorizontal: 16,
  },
  reactionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border.dark,
  },
  reactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reactionText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  reactionTextActive: {
    color: '#FF3B30',
  },
  commentsSection: {
    marginTop: 24,
    minHeight: 400,
  },
  errorText: {
    fontSize: 18,
    color: colors.text.secondary,
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
