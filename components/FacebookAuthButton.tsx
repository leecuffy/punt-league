import { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, Alert, Platform, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Facebook } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

WebBrowser.maybeCompleteAuthSession();

interface FacebookAuthButtonProps {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export default function FacebookAuthButton({ onSuccess, onError }: FacebookAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleFacebookSignIn() {
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Facebook sign-in is not available on web. Please use the mobile app.');
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
        options: {
          redirectTo: 'your-app-scheme://auth/callback',
          scopes: 'email,public_profile',
        },
      });

      if (error) throw error;

      if (data.url) {
        const result = await WebBrowser.openAuthSessionAsync(
          data.url,
          'your-app-scheme://auth/callback'
        );

        if (result.type === 'success') {
          const { url } = result;
          const params = new URL(url).searchParams;
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');

          if (accessToken) {
            const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken || '',
            });

            if (sessionError) throw sessionError;

            if (sessionData.user) {
              await initializeFacebookUser(sessionData.user.id, sessionData.user);
            }

            onSuccess?.();
          }
        }
      }
    } catch (error: any) {
      console.error('Facebook sign in error:', error);
      Alert.alert('Error', error.message || 'Failed to sign in with Facebook');
      onError?.(error);
    } finally {
      setLoading(false);
    }
  }

  async function initializeFacebookUser(userId: string, user: any) {
    try {
      const facebookUserId = user.app_metadata?.provider_id || user.user_metadata?.sub;
      const facebookEmail = user.email;
      const facebookProfileUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture;

      await supabase.from('user_profiles_extended').upsert({
        user_id: userId,
        facebook_user_id: facebookUserId,
        facebook_email: facebookEmail,
        facebook_profile_url: facebookProfileUrl,
        online_status: true,
        last_seen_at: new Date().toISOString(),
      });

      await supabase.from('user_profiles').upsert({
        id: userId,
        total_tokens: 100,
      });

      const { data: league } = await supabase
        .from('leagues')
        .select('id')
        .eq('is_global', true)
        .maybeSingle();

      if (league) {
        await supabase.from('league_members').upsert({
          league_id: league.id,
          user_id: userId,
        });
      }
    } catch (error) {
      console.error('Error initializing Facebook user:', error);
    }
  }

  return (
    <TouchableOpacity
      style={[styles.button, loading && styles.buttonDisabled]}
      onPress={handleFacebookSignIn}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color="#1877F2" />
      ) : (
        <View style={styles.buttonContent}>
          <View style={styles.iconCircle}>
            <Facebook size={20} color="#1877F2" fill="#1877F2" />
          </View>
          <Text style={styles.buttonText}>Continue with Facebook</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});
