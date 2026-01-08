import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { Info } from 'lucide-react-native';
import { colors } from '../lib/theme';
import { BetTypeInfo, calculateTotalStake, calculateMaxPotentialReturn } from '../lib/betTypeCalculator';

interface BetTypeCardProps {
  betType: BetTypeInfo;
  selectionCount: number;
  selections: Array<{ odds: number }>;
  unitStake: string;
  isSelected: boolean;
  onToggle: () => void;
  onStakeChange: (value: string) => void;
  onInfoPress: () => void;
}

export function BetTypeCard({
  betType,
  selectionCount,
  selections,
  unitStake,
  isSelected,
  onToggle,
  onStakeChange,
  onInfoPress,
}: BetTypeCardProps) {
  const betCount = betType.calculateBetCount(selectionCount);
  const stake = parseFloat(unitStake) || 0;
  const totalStake = calculateTotalStake(betType.name, selectionCount, stake);
  const potentialReturn = calculateMaxPotentialReturn(betType.name, selections, stake);

  return (
    <TouchableOpacity
      style={[styles.card, isSelected && styles.cardSelected]}
      onPress={onToggle}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <View style={styles.checkboxInner} />}
          </View>
          <View style={styles.titleContainer}>
            <Text style={styles.betTypeName}>{betType.displayName}</Text>
            <View style={styles.betCountBadge}>
              <Text style={styles.betCountText}>{betCount}x</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity onPress={onInfoPress} style={styles.infoButton}>
          <Info size={18} color="#666" />
        </TouchableOpacity>
      </View>

      {isSelected && (
        <>
          <View style={styles.stakeContainer}>
            <Text style={styles.stakeLabel}>Unit Stake:</Text>
            <TextInput
              style={styles.stakeInput}
              value={unitStake}
              onChangeText={onStakeChange}
              keyboardType="numeric"
              placeholder="0"
            />
            <Text style={styles.tokenLabel}>tokens</Text>
          </View>

          <View style={styles.calculationRow}>
            <Text style={styles.calculationLabel}>Total Stake:</Text>
            <Text style={styles.calculationValue}>{totalStake.toFixed(2)} tokens</Text>
          </View>

          <View style={styles.calculationRow}>
            <Text style={styles.calculationLabel}>Max Return:</Text>
            <Text style={[styles.calculationValue, styles.returnValue]}>
              {potentialReturn.toFixed(2)} tokens
            </Text>
          </View>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: colors.black,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  betTypeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2e7d32',
  },
  betCountBadge: {
    backgroundColor: '#2e7d32',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  betCountText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  infoButton: {
    padding: 4,
  },
  stakeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  stakeLabel: {
    fontSize: 14,
    color: '#666',
  },
  stakeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
    backgroundColor: '#fff',
  },
  tokenLabel: {
    fontSize: 14,
    color: '#666',
  },
  calculationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  calculationLabel: {
    fontSize: 14,
    color: '#666',
  },
  calculationValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  returnValue: {
    color: colors.primary,
    fontWeight: 'bold',
  },
});
