import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, View, StyleSheet, Text, ActivityIndicator } from 'react-native';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { supabase } from '@/lib/supabase';
import { BetslipProvider } from '@/contexts/BetslipContext';
import { SubscriptionProvider } from '@/contexts/SubscriptionContext';
import { adService } from '@/lib/adService';
import { connectionService } from '@/lib/connectionService';

export default function RootLayout() {
  useFrameworkReady();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const connected = await connectionService.initialize();

        if (!connected) {
          setConnectionError('Unable to connect to server. Please check your internet connection.');
          setIsAuthenticated(false);
          setIsInitializing(false);
          return;
        }

        setConnectionError(null);
        adService.initialize();
      } catch (error: any) {
        console.warn('App initialization failed:', error);
        setConnectionError('Connection error. Retrying...');
      } finally {
        setIsInitializing(false);
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
    if (isInitializing) return;

    const timeoutId = setTimeout(() => {
      if (isAuthenticated === null) {
        console.warn('Auth check timed out, assuming no session');
        setIsAuthenticated(false);
      }
    }, 10000);

    supabase.auth.getSession().then(({ data: { session } }) => {
      clearTimeout(timeoutId);
      console.log('Initial session:', session?.user?.email || 'No session');
      setIsAuthenticated(!!session);

      if (session?.user?.id) {
        adService.checkPremiumStatus(session.user.id).catch(err =>
          console.warn('Premium status check failed:', err)
        );
      }
    }).catch(err => {
      clearTimeout(timeoutId);
      console.warn('Session check failed:', err);
      setIsAuthenticated(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session?.user?.email || 'No session');
      setIsAuthenticated(!!session);

      if (session?.user?.id) {
        adService.checkPremiumStatus(session.user.id).catch(err =>
          console.warn('Premium status check failed:', err)
        );
      }
    });

    return () => {
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, [isInitializing]);

  useEffect(() => {
    if (isAuthenticated === null) return;

    const inAuthGroup = segments[0] === 'auth';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/auth');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, segments]);

  if (isInitializing || isAuthenticated === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00F6FF" />
        <Text style={styles.loadingText}>
          {connectionError || 'Connecting to server...'}
        </Text>
      </View>
    );
  }

  const content = (
    <SubscriptionProvider>
      <BetslipProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="auth" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="subscription" options={{ presentation: 'modal' }} />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style="auto" />
      </BetslipProvider>
    </SubscriptionProvider>
  );

  if (Platform.OS === 'web') {
    return <View style={styles.webContainer}>{content}</View>;
  }

  return content;
}

const styles = StyleSheet.create({
  webContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    maxWidth: 428,
    maxHeight: '100vh',
    marginHorizontal: 'auto',
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
  },
  loadingText: {
    marginTop: 16,
    color: '#FFFFFF',
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
