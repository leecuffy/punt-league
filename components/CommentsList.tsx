import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { colors } from '@/lib/theme';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import CommentItem from './CommentItem';
import CommentInput from './CommentInput';

interface Comment {
  id: string;
  user_id: string;
  content_type: string;
  content_id: string;
  comment_text: string;
  parent_comment_id: string | null;
  is_edited: boolean;
  created_at: string;
  username?: string;
  replies?: Comment[];
}

interface CommentsListProps {
  contentType: 'article' | 'insight' | 'quick_bite';
  contentId: string;
  onCommentCountChange?: (count: number) => void;
  isDarkMode?: boolean;
}

export default function CommentsList({
  contentType,
  contentId,
  onCommentCountChange,
  isDarkMode = false,
}: CommentsListProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyingToUsername, setReplyingToUsername] = useState('');

  useEffect(() => {
    checkAuth();
    loadComments();
    subscribeToComments();
  }, [contentId]);

  const checkAuth = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
      setIsAuthenticated(!!user);
    } catch (error) {
      console.error('Error checking auth:', error);
    }
  };

  const loadComments = async () => {
    try {
      const { data: commentsData, error } = await supabase
        .from('news_comments')
        .select(`
          id,
          user_id,
          content_type,
          content_id,
          comment_text,
          parent_comment_id,
          is_edited,
          created_at
        `)
        .eq('content_type', contentType)
        .eq('content_id', contentId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      const commentsWithUsernames = await Promise.all(
        (commentsData || []).map(async (comment) => {
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('username')
            .eq('user_id', comment.user_id)
            .maybeSingle();

          return {
            ...comment,
            username: profile?.username || 'Anonymous',
          };
        })
      );

      const organizedComments = organizeComments(commentsWithUsernames);
      setComments(organizedComments);
      onCommentCountChange?.(commentsWithUsernames.length);
    } catch (error) {
      console.error('Error loading comments:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const organizeComments = (commentsList: Comment[]): Comment[] => {
    const topLevelComments = commentsList.filter((c) => !c.parent_comment_id);
    const repliesMap = new Map<string, Comment[]>();

    commentsList
      .filter((c) => c.parent_comment_id)
      .forEach((reply) => {
        const parentId = reply.parent_comment_id!;
        if (!repliesMap.has(parentId)) {
          repliesMap.set(parentId, []);
        }
        repliesMap.get(parentId)!.push(reply);
      });

    return topLevelComments.map((comment) => ({
      ...comment,
      replies: repliesMap.get(comment.id) || [],
    }));
  };

  const subscribeToComments = () => {
    const channel = supabase
      .channel(`comments-${contentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'news_comments',
          filter: `content_id=eq.${contentId}`,
        },
        () => {
          loadComments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const handleAddComment = async (text: string) => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please log in to comment');
      return;
    }

    try {
      const { error } = await supabase.from('news_comments').insert({
        user_id: currentUserId!,
        content_type: contentType,
        content_id: contentId,
        comment_text: text,
        parent_comment_id: replyingToId,
      });

      if (error) throw error;

      setReplyingToId(null);
      setReplyingToUsername('');
      await loadComments();
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to post comment. Please try again.');
    }
  };

  const handleEditComment = async (text: string) => {
    if (!editingCommentId) return;

    try {
      const { error } = await supabase
        .from('news_comments')
        .update({ comment_text: text })
        .eq('id', editingCommentId);

      if (error) throw error;

      setEditingCommentId(null);
      setEditingText('');
      await loadComments();
    } catch (error) {
      console.error('Error editing comment:', error);
      Alert.alert('Error', 'Failed to edit comment. Please try again.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const { error } = await supabase
        .from('news_comments')
        .delete()
        .eq('id', commentId);

      if (error) throw error;

      await loadComments();
    } catch (error) {
      console.error('Error deleting comment:', error);
      Alert.alert('Error', 'Failed to delete comment. Please try again.');
    }
  };

  const startEdit = (commentId: string, currentText: string) => {
    setEditingCommentId(commentId);
    setEditingText(currentText);
    setReplyingToId(null);
  };

  const startReply = (commentId: string, username: string) => {
    setReplyingToId(commentId);
    setReplyingToUsername(username);
    setEditingCommentId(null);
  };

  const cancelEdit = () => {
    setEditingCommentId(null);
    setEditingText('');
  };

  const cancelReply = () => {
    setReplyingToId(null);
    setReplyingToUsername('');
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadComments();
  };

  const styles = getStyles(isDarkMode);

  if (loading) {
    return (
      <View style={styles.centerContent}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          Comments ({comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0)})
        </Text>
      </View>

      {isAuthenticated && !editingCommentId && (
        <CommentInput
          onSubmit={replyingToId ? handleAddComment : handleAddComment}
          onCancel={replyingToId ? cancelReply : undefined}
          placeholder={replyingToId ? 'Write a reply...' : 'Add a comment...'}
          replyingTo={replyingToUsername}
          isDarkMode={isDarkMode}
        />
      )}

      {editingCommentId && (
        <CommentInput
          onSubmit={handleEditComment}
          onCancel={cancelEdit}
          initialValue={editingText}
          isEditing
          isDarkMode={isDarkMode}
        />
      )}

      {!isAuthenticated && (
        <View style={styles.loginPrompt}>
          <Text style={styles.loginText}>Log in to join the conversation</Text>
        </View>
      )}

      <ScrollView
        style={styles.commentsList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={isDarkMode ? '#FFFFFF' : '#000000'}
          />
        }
      >
        {comments.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No comments yet</Text>
            <Text style={styles.emptySubtext}>Be the first to share your thoughts</Text>
          </View>
        ) : (
          comments.map((comment) => (
            <View key={comment.id}>
              <CommentItem
                id={comment.id}
                userId={comment.user_id}
                username={comment.username || 'Anonymous'}
                commentText={comment.comment_text}
                isEdited={comment.is_edited}
                createdAt={comment.created_at}
                currentUserId={currentUserId || undefined}
                onEdit={startEdit}
                onDelete={handleDeleteComment}
                onReply={startReply}
                isDarkMode={isDarkMode}
              />
              {comment.replies?.map((reply) => (
                <CommentItem
                  key={reply.id}
                  id={reply.id}
                  userId={reply.user_id}
                  username={reply.username || 'Anonymous'}
                  commentText={reply.comment_text}
                  isEdited={reply.is_edited}
                  createdAt={reply.created_at}
                  parentCommentId={comment.id}
                  currentUserId={currentUserId || undefined}
                  onEdit={startEdit}
                  onDelete={handleDeleteComment}
                  onReply={startReply}
                  isDarkMode={isDarkMode}
                />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const getStyles = (isDarkMode: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    centerContent: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: 40,
    },
    header: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: isDarkMode ? '#FFFFFF' : '#000000',
    },
    loginPrompt: {
      backgroundColor: isDarkMode ? '#1C1C1E' : '#F2F2F7',
      paddingVertical: 16,
      paddingHorizontal: 16,
      marginHorizontal: 16,
      marginVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
    },
    loginText: {
      fontSize: 14,
      fontWeight: '600',
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
    commentsList: {
      flex: 1,
      paddingHorizontal: 16,
    },
    emptyState: {
      paddingVertical: 40,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 16,
      fontWeight: '600',
      color: isDarkMode ? '#98989D' : '#8E8E93',
      marginBottom: 8,
    },
    emptySubtext: {
      fontSize: 14,
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
  });
