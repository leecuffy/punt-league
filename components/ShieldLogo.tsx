import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@/lib/theme';

interface ShieldLogoProps {
  size?: number;
}

export default function ShieldLogo({ size = 40 }: ShieldLogoProps) {
  const scale = size / 40;

  return (
    <View style={[styles.shield, { width: size, height: size * 1.15 }]}>
      <View style={[styles.shieldInner, { borderWidth: 2 * scale }]}>
        <Text style={[styles.puntText, { fontSize: 7 * scale, marginTop: 4 * scale }]}>PUNT</Text>
        <Text style={[styles.leagueText, { fontSize: 6 * scale }]}>LEAGUE</Text>
        <View style={[styles.divider, { height: 1 * scale, marginVertical: 2 * scale }]} />
        <View style={[styles.ball, { width: 8 * scale, height: 8 * scale }]}>
          <View style={[styles.ballPattern, { borderWidth: 0.5 * scale }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shield: {
    position: 'relative',
  },
  shieldInner: {
    flex: 1,
    backgroundColor: colors.black,
    borderColor: colors.primary,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingBottom: 4,
  },
  puntText: {
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 1,
  },
  leagueText: {
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 0.5,
    marginTop: -1,
  },
  divider: {
    width: '60%',
    backgroundColor: colors.primary,
  },
  ball: {
    borderRadius: 100,
    backgroundColor: '#F5F5DC',
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ballPattern: {
    width: '60%',
    height: '60%',
    borderRadius: 100,
    borderColor: colors.primary,
  },
});
