import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Send, Smile, Share2, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface ReplyingToMessage {
  id: string;
  message: string;
  userName: string;
}

interface ChatInputProps {
  chatRoomId: string;
  onBetSharePress?: () => void;
  replyingTo?: ReplyingToMessage | null;
  onClearReply?: () => void;
}

const COMMON_EMOJIS = ['👍', '👎', '🎉', '😂', '❤️', '🔥', '💯', '👏', '🙏', '💪'];

export default function ChatInput({
  chatRoomId,
  onBetSharePress,
  replyingTo,
  onClearReply,
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!message.trim() || sending) return;

    try {
      setSending(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert('Error', 'You must be logged in to send messages');
        return;
      }

      const isBanned = await checkIfBanned(user.id);
      if (isBanned) {
        Alert.alert('Banned', 'You are temporarily banned from chat');
        return;
      }

      const messageData: any = {
        chat_room_id: chatRoomId,
        user_id: user.id,
        message: message.trim(),
        message_type: 'text',
      };

      if (replyingTo) {
        messageData.reply_to_message_id = replyingTo.id;
        messageData.reply_to_message_text = replyingTo.message.substring(0, 100);
        messageData.reply_to_user_name = replyingTo.userName;
      }

      const { error } = await supabase.from('chat_messages').insert(messageData);

      if (error) throw error;

      setMessage('');
      setShowEmojis(false);
      onClearReply?.();
    } catch (error: any) {
      console.error('Error sending message:', error);
      Alert.alert('Error', error.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  }

  async function checkIfBanned(userId: string): Promise<boolean> {
    try {
      const { data } = await supabase.rpc('is_user_banned', {
        p_user_id: userId,
      });

      return data === true;
    } catch (error) {
      console.error('Error checking ban status:', error);
      return false;
    }
  }

  function handleEmojiSelect(emoji: string) {
    setMessage((prev) => prev + emoji);
  }

  function handleBetShare() {
    if (onBetSharePress) {
      onBetSharePress();
    } else {
      Alert.alert('Coming Soon', 'Bet sharing feature will be available soon!');
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {replyingTo && (
        <View style={styles.replyPreview}>
          <View style={styles.replyContent}>
            <Text style={styles.replyLabel}>Replying to {replyingTo.userName}</Text>
            <Text style={styles.replyText} numberOfLines={1}>
              {replyingTo.message}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.replyCloseButton}
            onPress={onClearReply}
          >
            <X size={20} color="#8E8E93" />
          </TouchableOpacity>
        </View>
      )}

      {showEmojis && (
        <View style={styles.emojiContainer}>
          {COMMON_EMOJIS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              style={styles.emojiButton}
              onPress={() => handleEmojiSelect(emoji)}
            >
              <Text style={styles.emoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.container}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => setShowEmojis(!showEmojis)}
        >
          <Smile size={24} color="#8E8E93" />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={2000}
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />

        <TouchableOpacity style={styles.iconButton} onPress={handleBetShare}>
          <Share2 size={20} color="#007AFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.sendButton, !message.trim() && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!message.trim() || sending}
        >
          <Send size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  replyPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F2F2F7',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  replyContent: {
    flex: 1,
    marginRight: 8,
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 2,
  },
  replyText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  replyCloseButton: {
    padding: 4,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    gap: 8,
  },
  iconButton: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  emojiContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    gap: 8,
  },
  emojiButton: {
    padding: 8,
  },
  emoji: {
    fontSize: 24,
  },
});
