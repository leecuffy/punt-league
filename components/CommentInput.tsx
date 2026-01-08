import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { X } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { useState, useEffect } from 'react';

interface CommentInputProps {
  onSubmit: (text: string) => Promise<void>;
  onCancel?: () => void;
  placeholder?: string;
  initialValue?: string;
  replyingTo?: string;
  isEditing?: boolean;
  isDarkMode?: boolean;
}

export default function CommentInput({
  onSubmit,
  onCancel,
  placeholder = 'Add a comment...',
  initialValue = '',
  replyingTo,
  isEditing = false,
  isDarkMode = false,
}: CommentInputProps) {
  const [text, setText] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const MAX_LENGTH = 1000;

  useEffect(() => {
    setText(initialValue);
  }, [initialValue]);

  const handleSubmit = async () => {
    if (!text.trim() || loading) return;

    setLoading(true);
    try {
      await onSubmit(text.trim());
      setText('');
    } catch (error) {
      console.error('Error submitting comment:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setText('');
    onCancel?.();
  };

  const styles = getStyles(isDarkMode);
  const remainingChars = MAX_LENGTH - text.length;
  const isNearLimit = remainingChars < 100;
  const canSubmit = text.trim().length > 0 && text.length <= MAX_LENGTH;

  return (
    <View style={styles.container}>
      {replyingTo && (
        <View style={styles.replyBanner}>
          <Text style={styles.replyText}>Replying to @{replyingTo}</Text>
          <TouchableOpacity onPress={handleCancel}>
            <X size={16} color={styles.replyText.color} />
          </TouchableOpacity>
        </View>
      )}

      {isEditing && (
        <View style={styles.editBanner}>
          <Text style={styles.editText}>Editing comment</Text>
          <TouchableOpacity onPress={handleCancel}>
            <X size={16} color={styles.editText.color} />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={isDarkMode ? '#98989D' : '#8E8E93'}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={MAX_LENGTH}
          editable={!loading}
        />
      </View>

      <View style={styles.footer}>
        <Text
          style={[
            styles.charCount,
            isNearLimit && styles.charCountWarning,
            remainingChars < 0 && styles.charCountError,
          ]}
        >
          {remainingChars} characters remaining
        </Text>

        <View style={styles.actions}>
          {(replyingTo || isEditing) && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
              disabled={loading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit || loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isEditing ? 'Save' : 'Post'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const getStyles = (isDarkMode: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: isDarkMode ? '#1C1C1E' : '#FFFFFF',
      borderRadius: 12,
      padding: 12,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDarkMode ? '#2C2C2E' : '#E5E5EA',
    },
    replyBanner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      marginBottom: 12,
    },
    replyText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
    },
    editBanner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      marginBottom: 12,
    },
    editText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#FF9500',
    },
    inputContainer: {
      minHeight: 80,
      marginBottom: 12,
    },
    input: {
      fontSize: 15,
      color: isDarkMode ? '#FFFFFF' : '#000000',
      lineHeight: 20,
      minHeight: 80,
      textAlignVertical: 'top',
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    charCount: {
      fontSize: 12,
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
    charCountWarning: {
      color: '#FF9500',
    },
    charCountError: {
      color: '#FF3B30',
    },
    actions: {
      flexDirection: 'row',
      gap: 8,
    },
    cancelButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
    },
    cancelButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: isDarkMode ? '#FFFFFF' : '#000000',
    },
    submitButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.primary,
      minWidth: 60,
      alignItems: 'center',
    },
    submitButtonDisabled: {
      opacity: 0.5,
    },
    submitButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#FFFFFF',
    },
  });
