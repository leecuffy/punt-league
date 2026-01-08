import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Plus } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface MessageReactionsProps {
  messageId: string;
  currentUserId: string | null;
}

const AVAILABLE_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '😠'];

interface ReactionCounts {
  [emoji: string]: number;
}

interface UserReactions {
  [emoji: string]: boolean;
}

export default function MessageReactions({
  messageId,
  currentUserId,
}: MessageReactionsProps) {
  const [reactions, setReactions] = useState<ReactionCounts>({});
  const [userReactions, setUserReactions] = useState<UserReactions>({});
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchReactions();
    const cleanup = subscribeToReactions();
    return cleanup;
  }, [messageId]);

  async function fetchReactions() {
    try {
      const { data, error } = await supabase
        .from('message_reactions')
        .select('emoji, user_id')
        .eq('message_id', messageId);

      if (error) throw error;

      const counts: ReactionCounts = {};
      const userReacted: UserReactions = {};

      data?.forEach((reaction) => {
        counts[reaction.emoji] = (counts[reaction.emoji] || 0) + 1;
        if (reaction.user_id === currentUserId) {
          userReacted[reaction.emoji] = true;
        }
      });

      setReactions(counts);
      setUserReactions(userReacted);
    } catch (error) {
      console.error('Error fetching reactions:', error);
    }
  }

  function subscribeToReactions() {
    const channel = supabase
      .channel(`message_reactions:${messageId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_reactions',
          filter: `message_id=eq.${messageId}`,
        },
        () => {
          fetchReactions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  async function handleReactionToggle(emoji: string) {
    if (!currentUserId || loading) return;

    try {
      setLoading(true);

      if (userReactions[emoji]) {
        const { error } = await supabase
          .from('message_reactions')
          .delete()
          .eq('message_id', messageId)
          .eq('user_id', currentUserId)
          .eq('emoji', emoji);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('message_reactions').insert({
          message_id: messageId,
          user_id: currentUserId,
          emoji,
        });

        if (error) throw error;
      }

      setShowPicker(false);
    } catch (error: any) {
      console.error('Error toggling reaction:', error);
    } finally {
      setLoading(false);
    }
  }

  const hasReactions = Object.keys(reactions).length > 0;

  return (
    <View style={styles.container}>
      {hasReactions && (
        <View style={styles.reactionsRow}>
          {AVAILABLE_EMOJIS.map((emoji) => {
            const count = reactions[emoji];
            if (!count) return null;

            const isUserReacted = userReactions[emoji];

            return (
              <TouchableOpacity
                key={emoji}
                style={[
                  styles.reactionButton,
                  isUserReacted && styles.reactionButtonActive,
                ]}
                onPress={() => handleReactionToggle(emoji)}
                disabled={loading}
              >
                <Text style={styles.reactionEmoji}>{emoji}</Text>
                <Text
                  style={[
                    styles.reactionCount,
                    isUserReacted && styles.reactionCountActive,
                  ]}
                >
                  {count}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <TouchableOpacity
        style={styles.addButton}
        onPress={() => setShowPicker(true)}
        disabled={loading}
      >
        <Plus size={16} color="#8E8E93" />
      </TouchableOpacity>

      <Modal
        visible={showPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPicker(false)}
        >
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerTitle}>React to message</Text>
            <View style={styles.emojiGrid}>
              {AVAILABLE_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={[
                    styles.emojiButton,
                    userReactions[emoji] && styles.emojiButtonActive,
                  ]}
                  onPress={() => handleReactionToggle(emoji)}
                  disabled={loading}
                >
                  <Text style={styles.emojiLarge}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  reactionButtonActive: {
    backgroundColor: '#007AFF20',
    borderColor: '#007AFF',
  },
  reactionEmoji: {
    fontSize: 14,
  },
  reactionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  reactionCountActive: {
    color: '#007AFF',
  },
  addButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    margin: 20,
    minWidth: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
    textAlign: 'center',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  emojiButton: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emojiButtonActive: {
    borderColor: '#007AFF',
    backgroundColor: '#007AFF20',
  },
  emojiLarge: {
    fontSize: 32,
  },
});
