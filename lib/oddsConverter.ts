/**
 * Odds Converter Utility
 * Converts between decimal and fractional odds formats
 */

/**
 * Converts decimal odds to English fractional format
 * Examples: 2.5 -> "6/4", 3.0 -> "2/1", 1.5 -> "1/2"
 */
export function decimalToFractional(decimal: number): string {
  // Handle special cases
  if (decimal === 1.0) return 'EVS'; // Evens
  if (decimal < 1.0) return '1/1'; // Invalid odds

  // Convert decimal to fractional
  // Decimal odds formula: (numerator/denominator) + 1
  // So: numerator/denominator = decimal - 1

  const fractionalValue = decimal - 1;

  // Find the best fractional representation
  const fraction = findBestFraction(fractionalValue);

  return `${fraction.numerator}/${fraction.denominator}`;
}

/**
 * Find the best fractional representation for a decimal value
 */
function findBestFraction(value: number): { numerator: number; denominator: number } {
  // Common betting fractions to check first
  const commonFractions = [
    { num: 1, den: 10 }, { num: 1, den: 9 }, { num: 1, den: 8 },
    { num: 1, den: 7 }, { num: 1, den: 6 }, { num: 1, den: 5 },
    { num: 2, den: 9 }, { num: 1, den: 4 }, { num: 2, den: 7 },
    { num: 3, den: 10 }, { num: 1, den: 3 }, { num: 4, den: 11 },
    { num: 2, den: 5 }, { num: 4, den: 9 }, { num: 1, den: 2 },
    { num: 8, den: 15 }, { num: 4, den: 7 }, { num: 8, den: 13 },
    { num: 4, den: 6 }, { num: 8, den: 11 }, { num: 4, den: 5 },
    { num: 5, den: 6 }, { num: 10, den: 11 }, { num: 1, den: 1 },
    { num: 11, den: 10 }, { num: 6, den: 5 }, { num: 5, den: 4 },
    { num: 11, den: 8 }, { num: 6, den: 4 }, { num: 13, den: 8 },
    { num: 7, den: 4 }, { num: 9, den: 5 }, { num: 15, den: 8 },
    { num: 2, den: 1 }, { num: 9, den: 4 }, { num: 5, den: 2 },
    { num: 11, den: 4 }, { num: 3, den: 1 }, { num: 10, den: 3 },
    { num: 7, den: 2 }, { num: 4, den: 1 }, { num: 9, den: 2 },
    { num: 5, den: 1 }, { num: 11, den: 2 }, { num: 6, den: 1 },
    { num: 13, den: 2 }, { num: 7, den: 1 }, { num: 15, den: 2 },
    { num: 8, den: 1 }, { num: 17, den: 2 }, { num: 9, den: 1 },
    { num: 10, den: 1 }, { num: 11, den: 1 }, { num: 12, den: 1 },
    { num: 14, den: 1 }, { num: 16, den: 1 }, { num: 20, den: 1 },
    { num: 25, den: 1 }, { num: 33, den: 1 }, { num: 50, den: 1 },
    { num: 66, den: 1 }, { num: 100, den: 1 }, { num: 150, den: 1 },
  ];

  // Check common fractions first
  for (const frac of commonFractions) {
    if (Math.abs((frac.num / frac.den) - value) < 0.005) {
      return { numerator: frac.num, denominator: frac.den };
    }
  }

  // If no common fraction matches, calculate from decimal
  // Use continued fraction algorithm for best approximation
  let numerator = Math.round(value * 100);
  let denominator = 100;

  // Simplify the fraction
  const gcd = findGCD(numerator, denominator);
  numerator = numerator / gcd;
  denominator = denominator / gcd;

  // If denominator is too large, round to nearest common fraction
  if (denominator > 20) {
    // Round to nearest half or quarter
    const rounded = Math.round(value * 4) / 4;
    return findBestFraction(rounded);
  }

  return { numerator, denominator };
}

/**
 * Find Greatest Common Divisor
 */
function findGCD(a: number, b: number): number {
  return b === 0 ? a : findGCD(b, a % b);
}

/**
 * Format odds for display (adds proper spacing and styling)
 */
export function formatFractionalOdds(decimal: number): string {
  return decimalToFractional(decimal);
}

/**
 * Convert fractional string back to decimal for calculations
 */
export function fractionalToDecimal(fractional: string): number {
  if (fractional === 'EVS') return 2.0;

  const parts = fractional.split('/');
  if (parts.length !== 2) return 1.0;

  const numerator = parseInt(parts[0]);
  const denominator = parseInt(parts[1]);

  if (isNaN(numerator) || isNaN(denominator) || denominator === 0) {
    return 1.0;
  }

  return (numerator / denominator) + 1;
}

/**
 * Format odds change for display (e.g., "5/2 → 3/1")
 */
export function formatOddsChange(oldOdds: number, newOdds: number): string {
  return `${formatFractionalOdds(oldOdds)} → ${formatFractionalOdds(newOdds)}`;
}
