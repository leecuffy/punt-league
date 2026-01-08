import { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, Alert, Platform } from 'react-native';
import { Facebook } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

WebBrowser.maybeCompleteAuthSession();

interface FacebookLinkButtonProps {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export default function FacebookLinkButton({ onSuccess, onError }: FacebookLinkButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleFacebookLink() {
    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'You must be logged in to link Facebook');
        return;
      }

      const redirectUrl = Platform.OS === 'web'
        ? window.location.origin
        : 'myapp://auth/callback';

      const { data, error } = await supabase.auth.linkIdentity({
        provider: 'facebook',
        options: {
          redirectTo: redirectUrl,
          scopes: 'email,public_profile',
        },
      });

      if (error) {
        throw error;
      }

      if (data.url) {
        if (Platform.OS === 'web') {
          window.location.href = data.url;
        } else {
          const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            'myapp://auth/callback'
          );

          if (result.type === 'success') {
            const { url } = result;
            const params = new URL(url).searchParams;

            if (params.get('access_token')) {
              await updateFacebookProfile(user.id);
              onSuccess?.();
            } else {
              Alert.alert('Error', 'No access token received from Facebook');
            }
          }
        }
      } else {
        Alert.alert('Error', 'No authentication URL received');
      }
    } catch (error: any) {
      console.error('Facebook link error:', error);
      const errorMessage = error.message || 'Failed to link Facebook account';
      Alert.alert('Facebook Link Error', errorMessage);
      onError?.(error);
    } finally {
      setLoading(false);
    }
  }

  async function updateFacebookProfile(userId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const facebookIdentity = user.identities?.find(
        (identity) => identity.provider === 'facebook'
      );

      if (facebookIdentity) {
        const facebookUserId = facebookIdentity.id;
        const facebookEmail = facebookIdentity.identity_data?.email;
        const facebookProfileUrl = facebookIdentity.identity_data?.picture;

        await supabase.from('user_profiles_extended').upsert({
          user_id: userId,
          facebook_user_id: facebookUserId,
          facebook_email: facebookEmail,
          facebook_profile_url: facebookProfileUrl,
          online_status: true,
          last_seen_at: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('Error updating Facebook profile:', error);
    }
  }

  return (
    <TouchableOpacity
      style={[styles.button, loading && styles.buttonDisabled]}
      onPress={handleFacebookLink}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color="#1877F2" />
      ) : (
        <>
          <Facebook size={20} color="#1877F2" />
          <Text style={styles.buttonText}>Link Facebook Account</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: 'rgba(24, 119, 242, 0.15)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(24, 119, 242, 0.3)',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1877F2',
  },
});
