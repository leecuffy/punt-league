import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Linking,
} from 'react-native';
import {
  Settings as SettingsIcon,
  Lock,
  FileText,
  ChevronRight,
  LogOut,
  Bell,
  MessageSquare,
  HelpCircle,
  Shield,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { analytics } from '@/lib/analytics';
import BannerManagement from '@/components/BannerManagement';
import RewardAdsManagement from '@/components/RewardAdsManagement';

interface UserPreferences {
  marketing_consent: boolean;
  data_analytics_consent: boolean;
  show_affiliate_offers: boolean;
}

export default function SettingsScreen() {
  const router = useRouter();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    loadSettings();
    checkAdminStatus();
    analytics.trackScreenView('settings');
  }, []);

  async function loadSettings() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('user_preferences')
        .select('marketing_consent, data_analytics_consent, show_affiliate_offers')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setPreferences(data);
      } else {
        setPreferences({
          marketing_consent: false,
          data_analytics_consent: true,
          show_affiliate_offers: true,
        });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  }

  async function checkAdminStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: adminUser } = await supabase
        .from('admin_users')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      setIsAdmin(!!adminUser);
    } catch (error) {
      console.error('Error checking admin status:', error);
    }
  }

  async function updatePreference(key: keyof UserPreferences, value: boolean) {
    if (!preferences) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const updated = { ...preferences, [key]: value };
      setPreferences(updated);

      await supabase
        .from('user_preferences')
        .upsert({ user_id: user.id, ...updated });
    } catch (error) {
      console.error('Error updating preference:', error);
    }
  }

  function openExternalLink(url: string) {
    Linking.openURL(url).catch(() =>
      Alert.alert('Error', 'Unable to open link')
    );
  }

  async function handleSignOut() {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.auth.signOut();
            } catch (error) {
              console.error('Error signing out:', error);
            }
          },
        },
      ]
    );
  }

  if (loading || !preferences) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SettingsIcon size={28} color="#007AFF" />
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.content}>
        <BannerManagement />

        <RewardAdsManagement />

        {isAdmin && (
          <Section title="Admin" icon={Shield}>
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => router.push('/admin')}
            >
              <View style={styles.settingLeft}>
                <Shield size={20} color="#007AFF" />
                <Text style={styles.settingLabel}>Admin Dashboard</Text>
              </View>
              <ChevronRight size={20} color="#8E8E93" />
            </TouchableOpacity>
            <Text style={styles.subText}>
              Monitor system health, manage leagues, and view analytics
            </Text>
          </Section>
        )}

        <Section title="Preferences" icon={Bell}>
          <SettingRow
            label="Marketing Communications"
            value={preferences.marketing_consent}
            type="toggle"
            onToggle={(value) => updatePreference('marketing_consent', value)}
          />
          <Text style={styles.subText}>
            Receive updates, promotions, and special offers
          </Text>

          <SettingRow
            label="Show Affiliate Offers"
            value={preferences.show_affiliate_offers}
            type="toggle"
            onToggle={(value) =>
              updatePreference('show_affiliate_offers', value)
            }
          />
          <Text style={styles.subText}>
            Display promotional offers from partners
          </Text>
        </Section>

        <Section title="Privacy & Data" icon={Lock}>
          <SettingRow
            label="Analytics & Performance Data"
            value={preferences.data_analytics_consent}
            type="toggle"
            onToggle={(value) =>
              updatePreference('data_analytics_consent', value)
            }
          />
          <Text style={styles.subText}>
            Help us improve the app by sharing usage data
          </Text>
        </Section>

        <Section title="Help & Support" icon={HelpCircle}>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => router.push('/support')}
          >
            <View style={styles.settingLeft}>
              <MessageSquare size={20} color="#007AFF" />
              <Text style={styles.settingLabel}>Contact Support</Text>
            </View>
            <ChevronRight size={20} color="#8E8E93" />
          </TouchableOpacity>
          <Text style={styles.subText}>
            Submit enquiries and get help with your account
          </Text>
        </Section>

        <Section title="Legal" icon={FileText}>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() =>
              Alert.alert(
                'Privacy Policy',
                'Privacy Policy\n\nEffective Date: December 5, 2024\n\nThis app collects and processes personal data to provide you with the best experience.\n\nData We Collect:\n- Account information (email)\n- App usage and preferences\n- Analytics data (with consent)\n\nYour Rights:\n- Access your data\n- Request data deletion\n- Withdraw consent\n\nContact: privacy@example.com',
                [{ text: 'OK' }]
              )
            }
          >
            <View style={styles.settingLeft}>
              <FileText size={20} color="#007AFF" />
              <Text style={styles.settingLabel}>Privacy Policy</Text>
            </View>
            <ChevronRight size={20} color="#8E8E93" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() =>
              Alert.alert(
                'Terms of Service',
                'Terms of Service\n\nEffective Date: December 5, 2024\n\n1. Account Terms\n- One account per person\n- Accurate information required\n- You are responsible for your account security\n\n2. Token System\n- Tokens have no real monetary value\n- Tokens cannot be exchanged for cash\n- Token balance may be adjusted for violations\n\n3. Acceptable Use\n- No cheating or exploiting\n- No harassment or abuse\n- Respect other users\n\n4. Termination\n- We may suspend accounts for violations\n- You may delete your account anytime\n\nFull terms available at: terms.example.com',
                [{ text: 'Accept' }]
              )
            }
          >
            <View style={styles.settingLeft}>
              <FileText size={20} color="#007AFF" />
              <Text style={styles.settingLabel}>Terms of Service</Text>
            </View>
            <ChevronRight size={20} color="#8E8E93" />
          </TouchableOpacity>
        </Section>

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
        >
          <LogOut size={20} color="#FF3B30" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Token Gaming App v1.0</Text>
          <Text style={styles.footerSubtext}>
            Tokens have no real monetary value
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: any;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Icon size={18} color="#007AFF" />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );
}

function SettingRow({
  label,
  value,
  type,
  onToggle,
}: {
  label: string;
  value: any;
  type: 'toggle' | 'text';
  onToggle?: (value: boolean) => void;
}) {
  return (
    <View style={styles.settingRow}>
      <Text style={styles.settingLabel}>{label}</Text>
      {type === 'toggle' && (
        <Switch value={value} onValueChange={onToggle} />
      )}
      {type === 'text' && <Text style={styles.settingValue}>{value}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    paddingTop: 60,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
  },
  content: {
    flex: 1,
  },
  loadingText: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  sectionContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginHorizontal: 16,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    color: '#000',
  },
  settingValue: {
    fontSize: 15,
    color: '#8E8E93',
  },
  subText: {
    fontSize: 12,
    color: '#8E8E93',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginVertical: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
  },
  footer: {
    padding: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    color: '#000',
    textAlign: 'center',
    marginBottom: 4,
    fontWeight: '600',
  },
  footerSubtext: {
    fontSize: 11,
    color: '#8E8E93',
    textAlign: 'center',
  },
});
