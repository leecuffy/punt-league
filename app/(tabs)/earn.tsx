import { View, StyleSheet } from 'react-native';
import AdsViewer from '@/components/AdsViewer';
import { colors } from '@/lib/theme';

export default function EarnScreen() {
  return (
    <View style={styles.container}>
      <AdsViewer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
});
