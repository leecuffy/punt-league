import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import NewsFeed from '@/components/NewsFeed';
import ProfileIcon from '@/components/ProfileIcon';

export default function NewsScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>LeaguePunt News</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.searchButton}>
              <Search size={24} color={colors.text.primary} />
            </TouchableOpacity>
            <ProfileIcon />
          </View>
        </View>
      </View>

      {/* News Feed */}
      <NewsFeed isDarkMode={true} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.darkBg,
  },
  header: {
    backgroundColor: colors.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchButton: {
    padding: 8,
  },
});
