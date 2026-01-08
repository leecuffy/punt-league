/**
 * Racing Permutations Utility
 *
 * Handles the generation of valid bet permutations when multiple horses
 * from the same race are selected in an accumulator bet.
 *
 * Example: 2 horses in Race 1 + 1 horse in Race 2 = 2 separate bets
 */

import { BetSelection } from './conflictResolution';

export interface RaceGroup {
  raceId: string | number;
  selections: BetSelection[];
}

export interface PermutationResult {
  hasMultipleFromSameRace: boolean;
  permutations: BetSelection[][];
  totalPermutations: number;
  raceGroups: RaceGroup[];
}

/**
 * Groups selections by race for racing bets
 */
function groupSelectionsByRace(selections: BetSelection[]): Map<string | number, BetSelection[]> {
  const raceMap = new Map<string | number, BetSelection[]>();

  for (const selection of selections) {
    if (selection.sport_type === 'racing') {
      const raceId = selection.event_id;
      if (!raceMap.has(raceId)) {
        raceMap.set(raceId, []);
      }
      raceMap.get(raceId)!.push(selection);
    }
  }

  return raceMap;
}

/**
 * Generate all valid permutations where only one horse per race is selected
 * Uses Cartesian product to create all possible combinations
 */
function generateCartesianProduct(arrays: BetSelection[][]): BetSelection[][] {
  if (arrays.length === 0) return [[]];
  if (arrays.length === 1) return arrays[0].map(item => [item]);

  const result: BetSelection[][] = [];
  const firstArray = arrays[0];
  const remainingProduct = generateCartesianProduct(arrays.slice(1));

  for (const item of firstArray) {
    for (const combination of remainingProduct) {
      result.push([item, ...combination]);
    }
  }

  return result;
}

/**
 * Analyzes selections and generates permutations if multiple horses from same race
 */
export function analyzeRacingPermutations(selections: BetSelection[]): PermutationResult {
  const racingSelections = selections.filter(s => s.sport_type === 'racing');
  const nonRacingSelections = selections.filter(s => s.sport_type !== 'racing');

  // If no racing selections, return as-is
  if (racingSelections.length === 0) {
    return {
      hasMultipleFromSameRace: false,
      permutations: [selections],
      totalPermutations: 1,
      raceGroups: [],
    };
  }

  // Group racing selections by race
  const raceMap = groupSelectionsByRace(racingSelections);
  const raceGroups: RaceGroup[] = Array.from(raceMap.entries()).map(([raceId, sels]) => ({
    raceId,
    selections: sels,
  }));

  // Check if any race has multiple selections
  const hasMultipleFromSameRace = Array.from(raceMap.values()).some(
    group => group.length > 1
  );

  if (!hasMultipleFromSameRace) {
    // No permutations needed
    return {
      hasMultipleFromSameRace: false,
      permutations: [selections],
      totalPermutations: 1,
      raceGroups,
    };
  }

  // Generate permutations using Cartesian product
  const groupedSelections = Array.from(raceMap.values());
  const racingPermutations = generateCartesianProduct(groupedSelections);

  // Add non-racing selections to each permutation
  const finalPermutations = racingPermutations.map(racingCombo => [
    ...racingCombo,
    ...nonRacingSelections,
  ]);

  return {
    hasMultipleFromSameRace: true,
    permutations: finalPermutations,
    totalPermutations: finalPermutations.length,
    raceGroups,
  };
}

/**
 * Calculate total stake considering permutations
 */
export function calculatePermutationStake(
  unitStake: number,
  totalPermutations: number,
  isEachWay: boolean
): number {
  const baseStake = unitStake * totalPermutations;
  return isEachWay ? baseStake * 2 : baseStake;
}

/**
 * Get a human-readable description of the permutations
 */
export function getPermutationDescription(result: PermutationResult): string {
  if (!result.hasMultipleFromSameRace) {
    return '';
  }

  const multiRaceGroups = result.raceGroups.filter(g => g.selections.length > 1);
  const descriptions = multiRaceGroups.map(group => {
    const raceNames = group.selections.map(s => s.event_name).filter((v, i, a) => a.indexOf(v) === i);
    return `${group.selections.length} horses from ${raceNames[0] || 'same race'}`;
  });

  return descriptions.join(', ');
}

/**
 * Validate that permutation count is within acceptable limits
 */
export function validatePermutationCount(
  totalPermutations: number,
  maxPermutations: number = 100
): { valid: boolean; message?: string } {
  if (totalPermutations > maxPermutations) {
    return {
      valid: false,
      message: `Too many permutations (${totalPermutations}). Maximum allowed is ${maxPermutations}. Please reduce your selections.`,
    };
  }

  return { valid: true };
}
