import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { supabase } from '@/lib/supabase';
import { Flag } from 'lucide-react-native';
import MessageReactions from './MessageReactions';
import MessageContextMenu from './MessageContextMenu';

interface ChatMessage {
  id: string;
  user_id: string;
  message: string;
  message_type: 'text' | 'bet_share' | 'system';
  metadata?: any;
  created_at: string;
  user_display_name?: string;
  facebook_profile_url?: string;
  reply_to_message_id?: string | null;
  reply_to_message_text?: string | null;
  reply_to_user_name?: string | null;
}

interface ReplyingToMessage {
  id: string;
  message: string;
  userName: string;
}

interface ChatMessageListProps {
  chatRoomId: string;
  onReply?: (message: ReplyingToMessage) => void;
}

const MESSAGES_PER_PAGE = 50;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function ChatMessageList({ chatRoomId, onReply }: ChatMessageListProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    fetchCurrentUser();
    fetchMessages();
    const cleanup = subscribeToMessages();
    return cleanup;
  }, [chatRoomId]);

  async function fetchCurrentUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
    }
  }

  async function fetchMessages(offset = 0) {
    try {
      if (offset === 0) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const { data, error } = await supabase.rpc('get_chat_messages_with_users', {
        p_chat_room_id: chatRoomId,
        p_limit: MESSAGES_PER_PAGE,
        p_offset: offset,
      });

      if (error) throw error;

      const messagesWithUsers = (data || []).map((msg: any) => ({
        id: msg.id,
        chat_room_id: msg.chat_room_id,
        user_id: msg.user_id,
        message: msg.message,
        message_type: msg.message_type,
        metadata: msg.metadata,
        created_at: msg.created_at,
        edited_at: msg.edited_at,
        is_deleted: msg.is_deleted,
        reply_to_message_id: msg.reply_to_message_id,
        reply_to_message_text: msg.reply_to_message_text,
        reply_to_user_name: msg.reply_to_user_name,
        user_display_name: msg.user_display_name || 'User',
        facebook_profile_url: msg.facebook_profile_url,
      }));

      if (offset === 0) {
        setMessages(messagesWithUsers.reverse());
      } else {
        setMessages((prev) => [...messagesWithUsers.reverse(), ...prev]);
      }

      setHasMore(data?.length === MESSAGES_PER_PAGE);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  function subscribeToMessages() {
    const channel = supabase
      .channel(`chat_messages:${chatRoomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `chat_room_id=eq.${chatRoomId}`,
        },
        async (payload) => {
          const newMessage = payload.new as ChatMessage;

          const messageWithPlaceholder = {
            ...newMessage,
            user_display_name: 'User',
            facebook_profile_url: undefined,
          };

          setMessages((prev) => [...prev, messageWithPlaceholder]);

          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);

          const { data: profileData } = await supabase
            .from('user_profiles')
            .select('username, display_name')
            .eq('id', newMessage.user_id)
            .maybeSingle();

          const { data: extendedData } = await supabase
            .from('user_profiles_extended')
            .select('facebook_profile_url')
            .eq('user_id', newMessage.user_id)
            .maybeSingle();

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === newMessage.id
                ? {
                    ...msg,
                    user_display_name:
                      profileData?.username ||
                      profileData?.display_name ||
                      'User',
                    facebook_profile_url: extendedData?.facebook_profile_url,
                  }
                : msg
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  async function handleLoadMore() {
    if (!hasMore || loadingMore) return;
    await fetchMessages(messages.length);
  }

  function handleMessageLongPress(message: ChatMessage) {
    setSelectedMessage(message);
    setContextMenuVisible(true);
  }

  function handleReply() {
    if (selectedMessage && onReply) {
      onReply({
        id: selectedMessage.id,
        message: selectedMessage.message,
        userName: selectedMessage.user_display_name || 'User',
      });
    }
  }

  function handleReact() {
  }

  async function handleReportMessage() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !selectedMessage) return;

      await supabase.from('reported_messages').insert({
        message_id: selectedMessage.id,
        reported_by: user.id,
        reason: 'Inappropriate content',
      });

      alert('Message reported successfully');
    } catch (error) {
      console.error('Error reporting message:', error);
      alert('Failed to report message');
    }
  }

  function renderMessage({ item }: { item: ChatMessage }) {
    const isOwnMessage = item.user_id === currentUserId;
    const isSystemMessage = item.message_type === 'system';
    const isBetShare = item.message_type === 'bet_share';

    if (isSystemMessage) {
      return (
        <View style={styles.systemMessageContainer}>
          <Text style={styles.systemMessageText}>{item.message}</Text>
        </View>
      );
    }

    if (isBetShare && item.metadata) {
      const betData = item.metadata;
      const isSettled = betData.status && betData.status !== 'pending';
      const isWon = betData.status === 'won';

      return (
        <View style={styles.betShareContainer}>
          <View style={styles.betShareHeader}>
            <Text style={styles.betShareUsername}>{item.user_display_name}</Text>
            <Text style={styles.timestamp}>
              {new Date(item.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
          <View style={[
            styles.betCard,
            isSettled && (isWon ? styles.betCardWon : styles.betCardLost)
          ]}>
            <View style={styles.betCardHeader}>
              <View style={styles.betCardHeaderLeft}>
                <Text style={styles.betCardType}>{betData.bet_type}</Text>
                {isSettled && (
                  <View style={[styles.statusBadge, isWon ? styles.wonBadge : styles.lostBadge]}>
                    <Text style={styles.statusBadgeText}>{isWon ? 'WON' : 'LOST'}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.betCardReference}>#{betData.bet_reference}</Text>
            </View>
            <View style={styles.betCardDetails}>
              <View style={styles.betCardRow}>
                <Text style={styles.betCardLabel}>Stake:</Text>
                <Text style={styles.betCardValue}>{betData.stake} tokens</Text>
              </View>
              {betData.odds > 0 && (
                <View style={styles.betCardRow}>
                  <Text style={styles.betCardLabel}>Odds:</Text>
                  <Text style={styles.betCardValue}>{betData.odds.toFixed(2)}</Text>
                </View>
              )}
              {isSettled && betData.actual_return ? (
                <View style={styles.betCardRow}>
                  <Text style={styles.betCardLabel}>{isWon ? 'Won:' : 'Return:'}</Text>
                  <Text style={[styles.betCardValue, styles.betCardHighlight]}>
                    {betData.actual_return.toFixed(2)} tokens
                  </Text>
                </View>
              ) : (
                <View style={styles.betCardRow}>
                  <Text style={styles.betCardLabel}>Potential:</Text>
                  <Text style={[styles.betCardValue, styles.betCardHighlight]}>
                    {betData.potential_return.toFixed(2)} tokens
                  </Text>
                </View>
              )}
            </View>
            {betData.selections && betData.selections.length > 0 && (
              <View style={styles.betCardSelections}>
                {betData.selections.map((sel: any, idx: number) => (
                  <Text key={idx} style={styles.betCardSelection} numberOfLines={1}>
                    • {sel.event}: {sel.selection}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.messageWrapper}>
        <TouchableOpacity
          style={[
            styles.messageContainer,
            isOwnMessage ? styles.ownMessage : styles.otherMessage,
          ]}
          onLongPress={() => handleMessageLongPress(item)}
          delayLongPress={500}
          activeOpacity={0.9}
        >
          <View style={styles.messageHeader}>
            <Text style={styles.senderName}>{item.user_display_name}</Text>
            <Text style={styles.timestamp}>
              {new Date(item.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>

          {item.reply_to_message_id && item.reply_to_message_text && (
            <TouchableOpacity style={styles.replyPreviewInMessage}>
              <View style={styles.replyPreviewBar} />
              <View style={styles.replyPreviewContent}>
                <Text style={styles.replyPreviewName}>
                  {item.reply_to_user_name || 'User'}
                </Text>
                <Text
                  style={[
                    styles.replyPreviewText,
                    isOwnMessage && styles.replyPreviewTextOwn,
                  ]}
                  numberOfLines={1}
                >
                  {item.reply_to_message_text}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <Text style={[styles.messageText, isOwnMessage && styles.ownMessageText]}>
            {item.message}
          </Text>
        </TouchableOpacity>

        <MessageReactions messageId={item.id} currentUserId={currentUserId} />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        extraData={messages.length}
        contentContainerStyle={styles.listContent}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator size="small" color="#007AFF" style={styles.loader} /> : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No messages yet. Start the conversation!</Text>
          </View>
        }
      />

      <MessageContextMenu
        visible={contextMenuVisible}
        isOwnMessage={selectedMessage?.user_id === currentUserId}
        onReply={handleReply}
        onReact={handleReact}
        onReport={handleReportMessage}
        onClose={() => setContextMenuVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  messageWrapper: {
    marginBottom: 8,
  },
  messageContainer: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    position: 'relative',
  },
  ownMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#007AFF',
  },
  otherMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  replyPreviewInMessage: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
    gap: 8,
  },
  replyPreviewBar: {
    width: 3,
    backgroundColor: '#007AFF',
    borderRadius: 2,
  },
  replyPreviewContent: {
    flex: 1,
  },
  replyPreviewName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 2,
  },
  replyPreviewText: {
    fontSize: 12,
    color: '#666',
  },
  replyPreviewTextOwn: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  timestamp: {
    fontSize: 11,
    color: '#8E8E93',
  },
  messageText: {
    fontSize: 15,
    color: '#000',
    lineHeight: 20,
  },
  ownMessageText: {
    color: '#FFFFFF',
  },
  systemMessageContainer: {
    alignSelf: 'center',
    backgroundColor: '#F2F2F7',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginVertical: 8,
  },
  systemMessageText: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  loader: {
    marginVertical: 16,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 15,
    color: '#8E8E93',
    textAlign: 'center',
  },
  betShareContainer: {
    marginBottom: 12,
    maxWidth: '85%',
    alignSelf: 'flex-start',
  },
  betShareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  betShareUsername: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  betCard: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  betCardWon: {
    backgroundColor: '#34C759',
  },
  betCardLost: {
    backgroundColor: '#FF3B30',
  },
  betCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.3)',
  },
  betCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  betCardType: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  wonBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  lostBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  betCardReference: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
    opacity: 0.8,
  },
  betCardDetails: {
    gap: 6,
    marginBottom: 8,
  },
  betCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  betCardLabel: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.8,
  },
  betCardValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  betCardHighlight: {
    fontSize: 14,
    fontWeight: '700',
  },
  betCardSelections: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.3)',
    gap: 4,
  },
  betCardSelection: {
    fontSize: 11,
    color: '#FFFFFF',
    opacity: 0.9,
  },
});
