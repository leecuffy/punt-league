import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { Flame, Receipt, Trophy, Wallet, Settings, Award, Gift, Newspaper } from 'lucide-react-native';
import { BetslipButton, BetslipPanel } from '@/components/Betslip';
import { colors } from '@/lib/theme';

export default function TabLayout() {
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.gray[500],
          tabBarStyle: {
            backgroundColor: colors.darkBg,
            borderTopWidth: 1,
            borderTopColor: colors.border.dark,
          },
        }}
      >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Events',
          tabBarIcon: ({ size, color }) => <Flame size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="news"
        options={{
          title: 'News',
          tabBarIcon: ({ size, color }) => <Newspaper size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="mybets"
        options={{
          title: 'My Bets',
          tabBarIcon: ({ size, color }) => <Receipt size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="leagues"
        options={{
          title: 'My Leagues',
          tabBarIcon: ({ size, color }) => <Trophy size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ size, color }) => <Wallet size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="earn"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="badges"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="support"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ size, color }) => <Settings size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="racing"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="soccer"
        options={{
          href: null,
        }}
      />
    </Tabs>
    <BetslipButton />
    <BetslipPanel />
    </>
  );
}
