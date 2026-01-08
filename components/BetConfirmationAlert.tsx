import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { CheckCircle2, Eye, X, MessageCircle } from 'lucide-react-native';
import { colors } from '../lib/theme';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';

interface BetConfirmationAlertProps {
  visible: boolean;
  betReference: string;
  betType: string;
  stake: number;
  odds?: number;
  potentialReturn: number;
  legCount?: number;
  combinationCount?: number;
  betId?: string;
  selections?: Array<{ event: string; selection: string }>;
  onClose: () => void;
}

export function BetConfirmationAlert({
  visible,
  betReference,
  betType,
  stake,
  odds,
  potentialReturn,
  legCount,
  combinationCount,
  betId,
  selections = [],
  onClose,
}: BetConfirmationAlertProps) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);

  const formatBetType = (type: string) => {
    switch (type) {
      case 'single':
        return 'Single Bet';
      case 'accumulator':
        return `${legCount}-Fold Accumulator`;
      case 'doubles':
        return 'Doubles';
      case 'trebles':
        return 'Trebles';
      case '4fold':
        return '4 Folds';
      case '5fold':
        return '5 Folds';
      case '6fold':
        return '6 Folds';
      case 'trixie':
        return 'Trixie';
      case 'patent':
        return 'Patent';
      case 'yankee':
        return 'Yankee';
      case 'canadian':
        return 'Canadian';
      case 'heinz':
        return 'Heinz';
      case 'super_heinz':
        return 'Super Heinz';
      case 'lucky15':
        return 'Lucky 15';
      case 'lucky31':
        return 'Lucky 31';
      case 'lucky63':
        return 'Lucky 63';
      default:
        return 'Multiple Bet';
    }
  };

  const handleViewMyBets = () => {
    onClose();
    router.push('/(tabs)/mybets');
  };

  async function handleShareToChat() {
    if (!betId) {
      Alert.alert('Error', 'Cannot share bet at this time');
      return;
    }

    try {
      setSharing(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert('Error', 'You must be logged in to share bets');
        return;
      }

      // Find the global league chat room
      const { data: globalLeague } = await supabase
        .from('leagues')
        .select('id')
        .eq('is_global', true)
        .maybeSingle();

      if (!globalLeague) {
        Alert.alert('Error', 'Global chat not available');
        return;
      }

      const { data: chatRoom } = await supabase
        .from('chat_rooms')
        .select('id')
        .eq('room_type', 'league')
        .eq('league_id', globalLeague.id)
        .maybeSingle();

      if (!chatRoom) {
        Alert.alert('Error', 'Global chat not available');
        return;
      }

      const betData = {
        bet_reference: betReference,
        bet_type: formatBetType(betType),
        stake,
        odds: odds || 0,
        potential_return: potentialReturn,
        status: 'pending',
        selections: selections.slice(0, 3),
        leg_count: legCount,
        combination_count: combinationCount,
      };

      // Create chat message with bet share
      const { error: messageError } = await supabase.from('chat_messages').insert({
        chat_room_id: chatRoom.id,
        user_id: user.id,
        message: `Shared a ${formatBetType(betType)}`,
        message_type: 'bet_share',
        metadata: betData,
      });

      if (messageError) throw messageError;

      // Also track in social_bet_shares for analytics
      await supabase.from('social_bet_shares').insert({
        bet_id: betId,
        bet_type: betType,
        user_id: user.id,
        share_platform: 'chat_global',
        chat_room_id: chatRoom.id,
        bet_data: betData,
      });

      Alert.alert('Success', 'Bet shared to Global Chat!');
    } catch (error: any) {
      console.error('Error sharing to chat:', error);
      Alert.alert('Error', error.message || 'Failed to share bet');
    } finally {
      setSharing(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.alertContainer}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <X size={20} color="#666" />
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <CheckCircle2 size={48} color={colors.primary} />
          </View>

          <Text style={styles.title}>Bet Placed Successfully!</Text>

          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Bet Reference:</Text>
              <Text style={styles.detailValue}>{betReference}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Bet Type:</Text>
              <Text style={styles.detailValue}>{formatBetType(betType)}</Text>
            </View>

            {combinationCount && combinationCount > 1 && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Combinations:</Text>
                <Text style={styles.detailValue}>{combinationCount} bets</Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Total Stake:</Text>
              <Text style={styles.detailValue}>{stake.toFixed(2)} tokens</Text>
            </View>

            {odds && betType === 'single' && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Odds:</Text>
                <Text style={styles.detailValue}>{odds.toFixed(2)}</Text>
              </View>
            )}

            <View style={styles.separator} />

            <View style={styles.returnRow}>
              <Text style={styles.returnLabel}>Potential Return:</Text>
              <Text style={styles.returnValue}>
                {potentialReturn.toFixed(2)} tokens
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.shareToChatButton}
            onPress={handleShareToChat}
            disabled={sharing}
          >
            <MessageCircle size={18} color="#FFFFFF" />
            <Text style={styles.shareToChatText}>Share to Global Chat</Text>
          </TouchableOpacity>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.viewBetsButton}
              onPress={handleViewMyBets}
            >
              <Eye size={18} color="#fff" />
              <Text style={styles.viewBetsButtonText}>View My Bets</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.doneButton}
              onPress={onClose}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alertContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 10,
  },
  iconContainer: {
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  detailsContainer: {
    width: '100%',
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  separator: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 8,
  },
  returnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  returnLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  returnValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
  },
  shareToChatButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    marginBottom: 16,
  },
  shareToChatText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  viewBetsButton: {
    backgroundColor: colors.black,
    padding: 14,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  viewBetsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  doneButton: {
    backgroundColor: colors.primary,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: colors.black,
    fontSize: 16,
    fontWeight: 'bold',
  },
});
