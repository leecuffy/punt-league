import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { ChevronDown, ChevronUp, Check } from 'lucide-react-native';
import { BetTypeCard } from './BetTypeCard';
import { getAvailableBetTypes, BetTypeInfo } from '../lib/betTypeCalculator';
import { colors } from '../lib/theme';

interface MultiplesSectionProps {
  selections: Array<{ odds: number; sport_type?: string }>;
  selectedBetTypes: Record<string, string>;
  onBetTypeToggle: (betType: string) => void;
  onStakeChange: (betType: string, stake: string) => void;
  isEachWay?: boolean;
  onEachWayToggle?: () => void;
}

export function MultiplesSection({
  selections,
  selectedBetTypes,
  onBetTypeToggle,
  onStakeChange,
  isEachWay = false,
  onEachWayToggle,
}: MultiplesSectionProps) {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    standard: true,
    full_cover: false,
    full_cover_singles: false,
  });

  const availableBetTypes = getAvailableBetTypes(selections.length);
  const allRacing = selections.length > 0 && selections.every(s => s.sport_type === 'racing');
  const showEachWay = allRacing && onEachWayToggle;

  const categorizedBetTypes = {
    standard: availableBetTypes.filter((t) => t.category === 'standard'),
    full_cover: availableBetTypes.filter((t) => t.category === 'full_cover'),
    full_cover_singles: availableBetTypes.filter((t) => t.category === 'full_cover_singles'),
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const showBetTypeInfo = (betType: BetTypeInfo) => {
    Alert.alert(betType.displayName, betType.description, [{ text: 'OK' }]);
  };

  const renderCategory = (
    title: string,
    category: string,
    betTypes: BetTypeInfo[]
  ) => {
    if (betTypes.length === 0) return null;

    const isExpanded = expandedCategories[category];

    return (
      <View key={category} style={styles.category}>
        <TouchableOpacity
          style={styles.categoryHeader}
          onPress={() => toggleCategory(category)}
        >
          <Text style={styles.categoryTitle}>{title}</Text>
          {isExpanded ? (
            <ChevronUp size={20} color="#666" />
          ) : (
            <ChevronDown size={20} color="#666" />
          )}
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.categoryContent}>
            {betTypes.map((betType) => (
              <BetTypeCard
                key={betType.name}
                betType={betType}
                selectionCount={selections.length}
                selections={selections}
                unitStake={selectedBetTypes[betType.name] || ''}
                isSelected={betType.name in selectedBetTypes}
                onToggle={() => onBetTypeToggle(betType.name)}
                onStakeChange={(stake) => onStakeChange(betType.name, stake)}
                onInfoPress={() => showBetTypeInfo(betType)}
              />
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Choose Bet Types</Text>
        <Text style={styles.availableCount}>
          {availableBetTypes.length} available
        </Text>
      </View>
      <Text style={styles.sectionSubtitle}>
        Select multiple bet types to place in one go
      </Text>

      {showEachWay && (
        <TouchableOpacity
          style={styles.eachWayToggle}
          onPress={onEachWayToggle}
          activeOpacity={0.7}
        >
          <View style={[styles.checkbox, isEachWay && styles.checkboxActive]}>
            {isEachWay && <Check size={14} color="#fff" />}
          </View>
          <View style={styles.eachWayInfo}>
            <Text style={styles.eachWayLabel}>Each Way</Text>
            <Text style={styles.eachWaySubtext}>
              Win + Place (costs double)
            </Text>
          </View>
        </TouchableOpacity>
      )}

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={true}
        nestedScrollEnabled
      >
        {renderCategory('Standard Multiples', 'standard', categorizedBetTypes.standard)}
        {renderCategory('Full Cover Bets', 'full_cover', categorizedBetTypes.full_cover)}
        {renderCategory(
          'Full Cover with Singles',
          'full_cover_singles',
          categorizedBetTypes.full_cover_singles
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fafafa',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  availableCount: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
  },
  scrollView: {
    maxHeight: 220,
  },
  category: {
    marginBottom: 16,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    marginBottom: 8,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  categoryContent: {
    paddingTop: 4,
  },
  eachWayToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  eachWayInfo: {
    flex: 1,
  },
  eachWayLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  eachWaySubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
});
