import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { Gift, X as CloseIcon, Check } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface ReferralCodeInputProps {
  onSuccess?: () => void;
  onDismiss?: () => void;
  showAsModal?: boolean;
}

export default function ReferralCodeInput({
  onSuccess,
  onDismiss,
  showAsModal = false,
}: ReferralCodeInputProps) {
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasUsedCode, setHasUsedCode] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    checkReferralStatus();
  }, []);

  async function checkReferralStatus() {
    try {
      setChecking(true);
      const { data, error } = await supabase.rpc('get_referral_status');

      if (error) throw error;

      if (data?.success && data?.has_used_referral_code) {
        setHasUsedCode(true);
      } else {
        setVisible(true);
      }
    } catch (error) {
      console.error('Error checking referral status:', error);
    } finally {
      setChecking(false);
    }
  }

  async function handleRedeem() {
    const code = referralCode.trim().toUpperCase();

    if (!code) {
      Alert.alert('Required', 'Please enter a referral code');
      return;
    }

    if (code.length !== 8) {
      Alert.alert('Invalid Code', 'Referral codes are 8 characters long');
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.rpc('redeem_referral_code', {
        p_referral_code: code,
      });

      if (error) throw error;

      if (data?.success) {
        Alert.alert('Success!', data.message, [
          {
            text: 'OK',
            onPress: () => {
              setVisible(false);
              onSuccess?.();
            },
          },
        ]);
      } else {
        Alert.alert('Error', data?.message || 'Failed to redeem referral code');
      }
    } catch (error: any) {
      console.error('Error redeeming referral code:', error);
      Alert.alert('Error', error.message || 'Failed to redeem referral code');
    } finally {
      setLoading(false);
    }
  }

  function handleSkip() {
    setVisible(false);
    onDismiss?.();
  }

  if (checking) {
    return null;
  }

  if (hasUsedCode) {
    return null;
  }

  const content = (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Gift size={32} color="#007AFF" />
        </View>
        <Text style={styles.title}>Have a Referral Code?</Text>
        <Text style={styles.subtitle}>
          Enter a friend's referral code to get 10 free tokens for both of you!
        </Text>
      </View>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Enter 8-character code"
          value={referralCode}
          onChangeText={setReferralCode}
          autoCapitalize="characters"
          maxLength={8}
          editable={!loading}
        />
      </View>

      <TouchableOpacity
        style={[styles.redeemButton, loading && styles.redeemButtonDisabled]}
        onPress={handleRedeem}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Check size={20} color="#FFFFFF" />
            <Text style={styles.redeemButtonText}>Redeem Code</Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.skipButton} onPress={handleSkip} disabled={loading}>
        <Text style={styles.skipButtonText}>Skip for now</Text>
      </TouchableOpacity>
    </View>
  );

  if (showAsModal) {
    return (
      <Modal
        visible={visible}
        animationType="fade"
        transparent
        onRequestClose={handleSkip}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity style={styles.closeButton} onPress={handleSkip}>
              <CloseIcon size={24} color="#8E8E93" />
            </TouchableOpacity>
            {content}
          </View>
        </View>
      </Modal>
    );
  }

  return visible ? content : null;
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    zIndex: 1,
  },
  container: {
    width: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  redeemButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  redeemButtonDisabled: {
    opacity: 0.6,
  },
  redeemButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  skipButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipButtonText: {
    color: '#8E8E93',
    fontSize: 15,
    fontWeight: '500',
  },
});
