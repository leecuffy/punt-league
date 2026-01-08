import { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { User, Crown } from 'lucide-react-native';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { colors } from '@/lib/theme';
import ProfileMenu from './ProfileMenu';

export default function ProfileIcon() {
  const { isPremium } = useSubscription();
  const [menuVisible, setMenuVisible] = useState(false);

  return (
    <>
      <TouchableOpacity onPress={() => setMenuVisible(true)} style={styles.container} activeOpacity={0.7}>
        <View style={[styles.iconCircle, isPremium && styles.premiumCircle]}>
          <User size={20} color={isPremium ? colors.gold : colors.primary} />
          {isPremium && (
            <View style={styles.crownBadge}>
              <Crown size={12} color={colors.gold} fill={colors.gold} />
            </View>
          )}
        </View>
      </TouchableOpacity>
      <ProfileMenu visible={menuVisible} onClose={() => setMenuVisible(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    marginLeft: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.darkCard,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  premiumCircle: {
    borderColor: colors.gold,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  crownBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.black,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gold,
  },
});
