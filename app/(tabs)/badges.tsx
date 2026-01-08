import { View, StyleSheet } from 'react-native';
import BadgesDisplay from '@/components/BadgesDisplay';

export default function BadgesScreen() {
  return (
    <View style={styles.container}>
      <BadgesDisplay />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
  },
});
