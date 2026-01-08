import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { MessageCircle, X as CloseIcon, Users } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import ChatMessageList from './ChatMessageList';
import ChatInput from './ChatInput';
import Toast from './Toast';

interface ReplyingToMessage {
  id: string;
  message: string;
  userName: string;
}

interface GlobalLeagueChatProps {
  leagueId?: string;
  leagueName?: string;
  isPrivate?: boolean;
  onClose?: () => void;
  standalone?: boolean;
}

export default function GlobalLeagueChat({
  leagueId,
  leagueName = 'Global League',
  isPrivate = false,
  onClose,
  standalone = true,
}: GlobalLeagueChatProps) {
  const [visible, setVisible] = useState(false);
  const [chatRoomId, setChatRoomId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalLeagueId, setGlobalLeagueId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ReplyingToMessage | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('success');

  useEffect(() => {
    initializeChat();
  }, [leagueId]);

  useEffect(() => {
    fetchOnlineUsers();
    const interval = setInterval(fetchOnlineUsers, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (chatRoomId && !visible) {
      fetchUnreadCount();

      const channel = supabase
        .channel(`chat_room:${chatRoomId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'chat_messages',
            filter: `chat_room_id=eq.${chatRoomId}`,
          },
          () => {
            fetchUnreadCount();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [chatRoomId, visible]);

  async function initializeChat() {
    try {
      setLoading(true);
      setError(null);

      let targetLeagueId = leagueId;

      // If no leagueId provided for standalone global chat, find the global league
      if (!targetLeagueId && standalone) {
        const { data: globalLeague, error: leagueError } = await supabase
          .from('leagues')
          .select('id')
          .eq('is_global', true)
          .maybeSingle();

        if (leagueError) {
          console.error('Error fetching global league:', leagueError);
          setError('Unable to find global league');
          setLoading(false);
          return;
        }

        if (globalLeague) {
          targetLeagueId = globalLeague.id;
          setGlobalLeagueId(globalLeague.id);
        } else {
          setError('Global league not found');
          setLoading(false);
          return;
        }
      }

      await fetchChatRoom(targetLeagueId || null);
    } catch (error) {
      // Silently handle initialization errors to prevent app crash
      console.warn('Chat initialization skipped');
    } finally {
      setLoading(false);
    }
  }

  async function fetchChatRoom(targetLeagueId: string | null) {
    try {
      const query = supabase
        .from('chat_rooms')
        .select('id')
        .eq('room_type', 'league');

      if (targetLeagueId) {
        query.eq('league_id', targetLeagueId);
      } else {
        query.is('league_id', null);
      }

      const { data, error } = await query.maybeSingle();

      if (error) {
        // Silently handle chat room errors to prevent app crash
        console.warn('Chat room not available:', error.message);
        return;
      }

      if (data) {
        setChatRoomId(data.id);
      } else {
        await createChatRoom(targetLeagueId);
      }
    } catch (error) {
      // Silently handle errors to prevent app crash
      console.warn('Chat room unavailable');
    }
  }

  async function createChatRoom(targetLeagueId: string | null) {
    try {
      const { data, error } = await supabase
        .from('chat_rooms')
        .insert({
          room_type: 'league',
          league_id: targetLeagueId,
          name: leagueName + ' Chat',
        })
        .select('id')
        .single();

      if (error) throw error;

      if (data) {
        setChatRoomId(data.id);

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          await supabase.from('chat_participants').insert({
            chat_room_id: data.id,
            user_id: user.id,
          });
        }
      }
    } catch (error) {
      console.error('Error creating chat room:', error);
      setError('Unable to create chat room');
    }
  }

  async function fetchUnreadCount() {
    if (!chatRoomId) return;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase.rpc('get_unread_count', {
        p_user_id: user.id,
        p_chat_room_id: chatRoomId,
      });

      if (!error && data !== null) {
        setUnreadCount(data);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  }

  async function fetchOnlineUsers() {
    try {
      const { count, error } = await supabase
        .from('user_profiles_extended')
        .select('user_id', { count: 'exact', head: true })
        .eq('online_status', true);

      if (!error && count !== null) {
        setOnlineUsers(count);
      }
    } catch (error) {
      console.error('Error fetching online users:', error);
    }
  }

  async function handleOpen() {
    setVisible(true);
    setUnreadCount(0);

    if (chatRoomId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        await supabase
          .from('chat_participants')
          .upsert({
            chat_room_id: chatRoomId,
            user_id: user.id,
            last_read_at: new Date().toISOString(),
          });
      }
    }
  }

  function handleClose() {
    if (onClose) {
      onClose();
    } else {
      setVisible(false);
    }
  }

  function handleReply(message: ReplyingToMessage) {
    setReplyingTo(message);
  }

  function handleClearReply() {
    setReplyingTo(null);
  }

  function showToast(message: string, type: 'success' | 'error' | 'info' = 'success') {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  const chatContent = (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>{leagueName}</Text>
          <View style={styles.onlineContainer}>
            <Users size={14} color="#34C759" />
            <Text style={styles.onlineText}>{onlineUsers} online</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
          <CloseIcon size={24} color="#8E8E93" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading chat...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={initializeChat}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : chatRoomId ? (
        <>
          <ChatMessageList chatRoomId={chatRoomId} onReply={handleReply} />
          <ChatInput
            chatRoomId={chatRoomId}
            replyingTo={replyingTo}
            onClearReply={handleClearReply}
          />
        </>
      ) : (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Unable to load chat</Text>
          <TouchableOpacity style={styles.retryButton} onPress={initializeChat}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );

  if (!standalone) {
    return chatContent;
  }

  return (
    <>
      <TouchableOpacity style={styles.floatingButton} onPress={handleOpen}>
        <MessageCircle size={24} color="#FFFFFF" />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleClose}
      >
        {chatContent}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  floatingButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  onlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  onlineText: {
    fontSize: 13,
    color: '#34C759',
    fontWeight: '600',
  },
  closeButton: {
    padding: 8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
