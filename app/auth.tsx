import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Trophy, Shield, Sparkles } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import FacebookAuthButton from '@/components/FacebookAuthButton';
import ShieldLogo from '@/components/ShieldLogo';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const router = useRouter();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        router.replace('/(tabs)');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function initializeUser(userId: string) {
    try {
      // Create user profile
      const { error: profileError } = await supabase
        .from('user_profiles')
        .insert({
          id: userId,
          total_tokens: 100,
        });

      if (profileError) throw profileError;

      // Get the global league
      const { data: league, error: leagueError } = await supabase
        .from('leagues')
        .select('id')
        .eq('is_global', true)
        .maybeSingle();

      if (leagueError) throw leagueError;

      // Add user to global league if it exists
      if (league) {
        const { error: memberError } = await supabase
          .from('league_members')
          .insert({
            league_id: league.id,
            user_id: userId,
          });

        if (memberError) throw memberError;
      }
    } catch (error) {
      console.error('Error initializing user:', error);
      throw error;
    }
  }

  async function handleAuth() {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    setStatusMessage(isSignUp ? 'Creating your account...' : 'Signing you in...');

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        console.log('Sign up successful:', data);

        if (data.user) {
          setStatusMessage('Initializing your account...');
          await initializeUser(data.user.id);
        }

        setStatusMessage('Account created! Redirecting...');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        console.log('Sign in successful:', data);
        setStatusMessage('Success! Redirecting...');
      }
    } catch (error: any) {
      console.error('Auth error:', error);
      setStatusMessage('');
      Alert.alert('Error', error.message || 'Authentication failed');
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0D0D0D', '#1A1A1A', '#0D0D0D']}
        style={styles.gradient}
      >
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <ShieldLogo size={80} />
                <View style={styles.sparkleContainer}>
                  <Sparkles size={20} color={colors.primary} style={styles.sparkle1} />
                  <Sparkles size={16} color={colors.primaryLight} style={styles.sparkle2} />
                </View>
              </View>
              <Text style={styles.title}>
                {isSignUp ? 'Join the League' : 'Welcome Back'}
              </Text>
              <Text style={styles.subtitle}>
                {isSignUp
                  ? 'Start your winning journey with 100 free tokens'
                  : 'Sign in to continue your winning streak'}
              </Text>
              {!isSignUp && (
                <View style={styles.featureRow}>
                  <View style={styles.featureItem}>
                    <Trophy size={16} color={colors.primary} />
                    <Text style={styles.featureText}>Compete</Text>
                  </View>
                  <View style={styles.featureDivider} />
                  <View style={styles.featureItem}>
                    <Shield size={16} color={colors.primary} />
                    <Text style={styles.featureText}>Win Prizes</Text>
                  </View>
                  <View style={styles.featureDivider} />
                  <View style={styles.featureItem}>
                    <Sparkles size={16} color={colors.primary} />
                    <Text style={styles.featureText}>Earn Tokens</Text>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.input}
                    placeholder="your@email.com"
                    placeholderTextColor="#666"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your password"
                    placeholderTextColor="#666"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete={isSignUp ? 'password-new' : 'password'}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleAuth}
                disabled={loading}
              >
                <LinearGradient
                  colors={[colors.primary, colors.primaryDark]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.buttonGradient}
                >
                  {loading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Text style={styles.buttonText}>
                      {isSignUp ? 'Create Account' : 'Sign In'}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {statusMessage ? (
                <View style={styles.statusContainer}>
                  <Sparkles size={14} color={colors.primary} />
                  <Text style={styles.statusText}>{statusMessage}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.switchButton}
                onPress={() => setIsSignUp(!isSignUp)}
                disabled={loading}
              >
                <Text style={styles.switchText}>
                  {isSignUp
                    ? 'Already have an account? '
                    : "Don't have an account? "}
                  <Text style={styles.switchTextBold}>
                    {isSignUp ? 'Sign In' : 'Sign Up'}
                  </Text>
                </Text>
              </TouchableOpacity>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
                <View style={styles.dividerLine} />
              </View>

              <FacebookAuthButton
                onSuccess={() => router.replace('/(tabs)')}
                onError={(error) => Alert.alert('Error', error.message)}
              />
            </View>

            <View style={styles.footer}>
              <View style={styles.securityBadge}>
                <Shield size={14} color={colors.primary} />
                <Text style={styles.securityText}>Your data is secure</Text>
              </View>
              <Text style={styles.footerText}>
                By continuing, you agree to our{' '}
                <Text style={styles.footerLink}>Terms of Service</Text> and{' '}
                <Text style={styles.footerLink}>Privacy Policy</Text>
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
  gradient: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    paddingTop: Platform.OS === 'web' ? 24 : 60,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logoContainer: {
    position: 'relative',
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleContainer: {
    position: 'absolute',
    width: 120,
    height: 120,
  },
  sparkle1: {
    position: 'absolute',
    top: 0,
    right: -10,
    opacity: 0.8,
  },
  sparkle2: {
    position: 'absolute',
    bottom: 10,
    left: -10,
    opacity: 0.6,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.white,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 15,
    color: colors.gray[400],
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(212, 175, 55, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.2)',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  featureDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(212, 175, 55, 0.3)',
    marginHorizontal: 16,
  },
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(212, 175, 55, 0.2)',
  },
  input: {
    padding: 16,
    fontSize: 16,
    color: colors.white,
  },
  button: {
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonGradient: {
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.black,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  switchButton: {
    padding: 16,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 14,
    color: colors.gray[400],
    fontWeight: '500',
  },
  switchTextBold: {
    color: colors.primary,
    fontWeight: '700',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
  },
  statusText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
  },
  footer: {
    marginTop: 48,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(212, 175, 55, 0.1)',
    gap: 16,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  securityText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  footerText: {
    fontSize: 11,
    color: colors.gray[500],
    textAlign: 'center',
    lineHeight: 18,
  },
  footerLink: {
    color: colors.primary,
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
  },
  dividerText: {
    marginHorizontal: 16,
    fontSize: 11,
    color: colors.gray[500],
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
