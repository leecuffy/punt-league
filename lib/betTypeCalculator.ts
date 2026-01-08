/**
 * Bet Type Calculator
 *
 * Provides functions to calculate combinations, stake totals, and potential returns
 * for various multiple bet types including Trixie, Patent, Yankee, Lucky bets, etc.
 */

export interface BetTypeInfo {
  name: string;
  displayName: string;
  description: string;
  minSelections: number;
  maxSelections: number;
  calculateBetCount: (selectionCount: number) => number;
  category: 'standard' | 'full_cover' | 'full_cover_singles' | 'specials';
  consolationMultiplier?: number; // For single winner bonuses
}

export interface BetCombination {
  indices: number[]; // Indices of selections in this combination
  betType: string; // e.g., 'double', 'treble', '4fold'
  combinedOdds: number;
  potentialReturn: number;
}

/**
 * Calculate nCr (combinations)
 */
function nCr(n: number, r: number): number {
  if (r > n) return 0;
  if (r === 0 || r === n) return 1;

  let result = 1;
  for (let i = 0; i < r; i++) {
    result *= (n - i);
    result /= (i + 1);
  }
  return Math.round(result);
}

/**
 * Generate all combinations of size r from array of indices
 */
function getCombinations(n: number, r: number): number[][] {
  const result: number[][] = [];
  const combination: number[] = [];

  function generate(start: number, depth: number) {
    if (depth === r) {
      result.push([...combination]);
      return;
    }

    for (let i = start; i <= n - r + depth; i++) {
      combination[depth] = i;
      generate(i + 1, depth + 1);
    }
  }

  generate(0, 0);
  return result;
}

/**
 * Bet type definitions
 */
export const BET_TYPES: Record<string, BetTypeInfo> = {
  // Standard multiples
  singles: {
    name: 'singles',
    displayName: 'Singles',
    description: 'Individual bets on each selection',
    minSelections: 1,
    maxSelections: 20,
    calculateBetCount: (n) => n,
    category: 'standard',
  },
  doubles: {
    name: 'doubles',
    displayName: 'Doubles',
    description: 'All possible 2-selection combinations',
    minSelections: 2,
    maxSelections: 20,
    calculateBetCount: (n) => nCr(n, 2),
    category: 'standard',
  },
  trebles: {
    name: 'trebles',
    displayName: 'Trebles',
    description: 'All possible 3-selection combinations',
    minSelections: 3,
    maxSelections: 20,
    calculateBetCount: (n) => nCr(n, 3),
    category: 'standard',
  },
  '4fold': {
    name: '4fold',
    displayName: '4 Folds',
    description: 'All possible 4-selection combinations',
    minSelections: 4,
    maxSelections: 20,
    calculateBetCount: (n) => nCr(n, 4),
    category: 'standard',
  },
  '5fold': {
    name: '5fold',
    displayName: '5 Folds',
    description: 'All possible 5-selection combinations',
    minSelections: 5,
    maxSelections: 20,
    calculateBetCount: (n) => nCr(n, 5),
    category: 'standard',
  },
  '6fold': {
    name: '6fold',
    displayName: '6 Folds',
    description: 'All possible 6-selection combinations',
    minSelections: 6,
    maxSelections: 20,
    calculateBetCount: (n) => nCr(n, 6),
    category: 'standard',
  },
  accumulator: {
    name: 'accumulator',
    displayName: 'Accumulator',
    description: 'All selections combined in one bet',
    minSelections: 2,
    maxSelections: 20,
    calculateBetCount: () => 1,
    category: 'standard',
  },

  // Full cover bets (no singles)
  trixie: {
    name: 'trixie',
    displayName: 'Trixie',
    description: '3 Doubles + 1 Treble (4 bets from 3 selections)',
    minSelections: 3,
    maxSelections: 3,
    calculateBetCount: () => 4, // 3 doubles + 1 treble
    category: 'full_cover',
  },
  patent: {
    name: 'patent',
    displayName: 'Patent',
    description: '3 Singles + 3 Doubles + 1 Treble (7 bets from 3 selections)',
    minSelections: 3,
    maxSelections: 3,
    calculateBetCount: () => 7,
    category: 'full_cover_singles',
  },
  yankee: {
    name: 'yankee',
    displayName: 'Yankee',
    description: '6 Doubles + 4 Trebles + 1 4-Fold (11 bets from 4 selections)',
    minSelections: 4,
    maxSelections: 4,
    calculateBetCount: () => 11,
    category: 'full_cover',
    consolationMultiplier: 3,
  },
  canadian: {
    name: 'canadian',
    displayName: 'Canadian',
    description: '10 Doubles + 10 Trebles + 5 4-Folds + 1 5-Fold (26 bets from 5 selections)',
    minSelections: 5,
    maxSelections: 5,
    calculateBetCount: () => 26,
    category: 'full_cover',
    consolationMultiplier: 4,
  },
  heinz: {
    name: 'heinz',
    displayName: 'Heinz',
    description: '15 Doubles + 20 Trebles + 15 4-Folds + 6 5-Folds + 1 6-Fold (57 bets from 6 selections)',
    minSelections: 6,
    maxSelections: 6,
    calculateBetCount: () => 57,
    category: 'full_cover',
    consolationMultiplier: 4,
  },
  super_heinz: {
    name: 'super_heinz',
    displayName: 'Super Heinz',
    description: 'All doubles to 7-fold from 7 selections (120 bets)',
    minSelections: 7,
    maxSelections: 7,
    calculateBetCount: () => 120,
    category: 'full_cover',
  },

  // Full cover with singles (Lucky bets)
  lucky15: {
    name: 'lucky15',
    displayName: 'Lucky 15',
    description: 'Yankee + 4 Singles (15 bets from 4 selections)',
    minSelections: 4,
    maxSelections: 4,
    calculateBetCount: () => 15,
    category: 'full_cover_singles',
    consolationMultiplier: 3,
  },
  lucky31: {
    name: 'lucky31',
    displayName: 'Lucky 31',
    description: 'Canadian + 5 Singles (31 bets from 5 selections)',
    minSelections: 5,
    maxSelections: 5,
    calculateBetCount: () => 31,
    category: 'full_cover_singles',
    consolationMultiplier: 4,
  },
  lucky63: {
    name: 'lucky63',
    displayName: 'Lucky 63',
    description: 'Heinz + 6 Singles (63 bets from 6 selections)',
    minSelections: 6,
    maxSelections: 6,
    calculateBetCount: () => 63,
    category: 'full_cover_singles',
    consolationMultiplier: 4,
  },
};

/**
 * Get available bet types for a given selection count
 */
export function getAvailableBetTypes(selectionCount: number): BetTypeInfo[] {
  return Object.values(BET_TYPES).filter(
    (type) => selectionCount >= type.minSelections && selectionCount <= type.maxSelections
  );
}

/**
 * Calculate total number of bets for a bet type
 */
export function calculateTotalBets(betType: string, selectionCount: number): number {
  const type = BET_TYPES[betType];
  if (!type) return 0;
  return type.calculateBetCount(selectionCount);
}

/**
 * Calculate total stake
 */
export function calculateTotalStake(betType: string, selectionCount: number, unitStake: number): number {
  const betCount = calculateTotalBets(betType, selectionCount);
  return betCount * unitStake;
}

/**
 * Generate all combinations for a given bet type
 */
export function generateCombinations(
  betType: string,
  selections: Array<{ odds: number }>,
  unitStake: number
): BetCombination[] {
  const n = selections.length;
  const combinations: BetCombination[] = [];

  switch (betType) {
    case 'singles':
      for (let i = 0; i < n; i++) {
        combinations.push({
          indices: [i],
          betType: 'single',
          combinedOdds: selections[i].odds,
          potentialReturn: unitStake * selections[i].odds,
        });
      }
      break;

    case 'doubles':
      getCombinations(n, 2).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'double',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case 'trebles':
      getCombinations(n, 3).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'treble',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case '4fold':
      getCombinations(n, 4).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: '4fold',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case '5fold':
      getCombinations(n, 5).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: '5fold',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case '6fold':
      getCombinations(n, 6).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: '6fold',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case 'accumulator':
      const allIndices = Array.from({ length: n }, (_, i) => i);
      const accOdds = selections.reduce((acc, sel) => acc * sel.odds, 1);
      combinations.push({
        indices: allIndices,
        betType: 'accumulator',
        combinedOdds: accOdds,
        potentialReturn: unitStake * accOdds,
      });
      break;

    case 'trixie':
      // 3 doubles
      getCombinations(n, 2).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'double',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      // 1 treble
      getCombinations(n, 3).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'treble',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case 'patent':
      // 3 singles
      for (let i = 0; i < n; i++) {
        combinations.push({
          indices: [i],
          betType: 'single',
          combinedOdds: selections[i].odds,
          potentialReturn: unitStake * selections[i].odds,
        });
      }
      // 3 doubles + 1 treble (same as trixie)
      getCombinations(n, 2).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'double',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      getCombinations(n, 3).forEach((combo) => {
        const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
        combinations.push({
          indices: combo,
          betType: 'treble',
          combinedOdds: odds,
          potentialReturn: unitStake * odds,
        });
      });
      break;

    case 'yankee':
      // 6 doubles + 4 trebles + 1 4-fold
      [2, 3, 4].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : '4fold';
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'canadian':
      // 10 doubles + 10 trebles + 5 4-folds + 1 5-fold
      [2, 3, 4, 5].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : size === 4 ? '4fold' : '5fold';
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'heinz':
      // 15 doubles + 20 trebles + 15 4-folds + 6 5-folds + 1 6-fold
      [2, 3, 4, 5, 6].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : `${size}fold`;
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'super_heinz':
      // All combinations from 2 to 7
      [2, 3, 4, 5, 6, 7].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : `${size}fold`;
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'lucky15':
      // 4 singles + yankee (15 total)
      for (let i = 0; i < n; i++) {
        combinations.push({
          indices: [i],
          betType: 'single',
          combinedOdds: selections[i].odds,
          potentialReturn: unitStake * selections[i].odds,
        });
      }
      [2, 3, 4].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : '4fold';
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'lucky31':
      // 5 singles + canadian (31 total)
      for (let i = 0; i < n; i++) {
        combinations.push({
          indices: [i],
          betType: 'single',
          combinedOdds: selections[i].odds,
          potentialReturn: unitStake * selections[i].odds,
        });
      }
      [2, 3, 4, 5].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : size === 4 ? '4fold' : '5fold';
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;

    case 'lucky63':
      // 6 singles + heinz (63 total)
      for (let i = 0; i < n; i++) {
        combinations.push({
          indices: [i],
          betType: 'single',
          combinedOdds: selections[i].odds,
          potentialReturn: unitStake * selections[i].odds,
        });
      }
      [2, 3, 4, 5, 6].forEach((size) => {
        const typeName = size === 2 ? 'double' : size === 3 ? 'treble' : `${size}fold`;
        getCombinations(n, size).forEach((combo) => {
          const odds = combo.reduce((acc, idx) => acc * selections[idx].odds, 1);
          combinations.push({
            indices: combo,
            betType: typeName,
            combinedOdds: odds,
            potentialReturn: unitStake * odds,
          });
        });
      });
      break;
  }

  return combinations;
}

/**
 * Calculate potential return range (min to max) for a bet type
 */
export function calculatePotentialReturnRange(
  betType: string,
  selections: Array<{ odds: number }>,
  unitStake: number
): { min: number; max: number } {
  const combinations = generateCombinations(betType, selections, unitStake);

  if (combinations.length === 0) {
    return { min: 0, max: 0 };
  }

  const returns = combinations.map((c) => c.potentialReturn);
  return {
    min: Math.min(...returns),
    max: Math.max(...returns),
  };
}

/**
 * Calculate total potential return if all bets win
 */
export function calculateMaxPotentialReturn(
  betType: string,
  selections: Array<{ odds: number }>,
  unitStake: number
): number {
  const combinations = generateCombinations(betType, selections, unitStake);
  return combinations.reduce((sum, combo) => sum + combo.potentialReturn, 0);
}
