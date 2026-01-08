import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Edit2, Trash2, MessageCircle } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface CommentItemProps {
  id: string;
  userId: string;
  username: string;
  commentText: string;
  isEdited: boolean;
  createdAt: string;
  parentCommentId?: string;
  currentUserId?: string;
  onEdit: (commentId: string, currentText: string) => void;
  onDelete: (commentId: string) => void;
  onReply: (commentId: string, username: string) => void;
  isDarkMode?: boolean;
}

export default function CommentItem({
  id,
  userId,
  username,
  commentText,
  isEdited,
  createdAt,
  parentCommentId,
  currentUserId,
  onEdit,
  onDelete,
  onReply,
  isDarkMode = false,
}: CommentItemProps) {
  const isOwner = currentUserId === userId;
  const isReply = !!parentCommentId;

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const commented = new Date(date);
    const seconds = Math.floor((now.getTime() - commented.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return `${Math.floor(seconds / 604800)}w ago`;
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(id),
        },
      ]
    );
  };

  const styles = getStyles(isDarkMode, isReply);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{username.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.headerInfo}>
          <View style={styles.userRow}>
            <Text style={styles.username}>{username}</Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.time}>{formatTimeAgo(createdAt)}</Text>
            {isEdited && <Text style={styles.edited}>(edited)</Text>}
          </View>
        </View>
      </View>

      <Text style={styles.commentText}>{commentText}</Text>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onReply(id, username)}
        >
          <MessageCircle size={14} color={styles.actionIcon.color} />
          <Text style={styles.actionText}>Reply</Text>
        </TouchableOpacity>

        {isOwner && (
          <>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onEdit(id, commentText)}
            >
              <Edit2 size={14} color={styles.actionIcon.color} />
              <Text style={styles.actionText}>Edit</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleDelete}>
              <Trash2 size={14} color="#FF3B30" />
              <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const getStyles = (isDarkMode: boolean, isReply: boolean) =>
  StyleSheet.create({
    container: {
      paddingVertical: 12,
      paddingLeft: isReply ? 40 : 0,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? '#2C2C2E' : '#F2F2F7',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 8,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 8,
    },
    avatarText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    headerInfo: {
      flex: 1,
    },
    userRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    username: {
      fontSize: 14,
      fontWeight: '600',
      color: isDarkMode ? '#FFFFFF' : '#000000',
      marginRight: 6,
    },
    dot: {
      fontSize: 14,
      color: isDarkMode ? '#48484A' : '#C7C7CC',
      marginHorizontal: 4,
    },
    time: {
      fontSize: 12,
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
    edited: {
      fontSize: 12,
      color: isDarkMode ? '#98989D' : '#8E8E93',
      fontStyle: 'italic',
      marginLeft: 4,
    },
    commentText: {
      fontSize: 14,
      color: isDarkMode ? '#FFFFFF' : '#000000',
      lineHeight: 20,
      marginBottom: 8,
      paddingLeft: 40,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 40,
      gap: 16,
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    actionIcon: {
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
    actionText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDarkMode ? '#98989D' : '#8E8E93',
    },
    deleteText: {
      color: '#FF3B30',
    },
  });
