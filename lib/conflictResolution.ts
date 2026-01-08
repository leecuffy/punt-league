import { formatFractionalOdds } from './oddsConverter';

export interface BetSelection {
  sport_type: 'soccer' | 'racing';
  event_id: string | number;
  market_type: string;
  selection: string;
  odds: number;
  event_name: string;
  event_start_time?: string;
  added_timestamp?: number;
  runner_id?: string;
}

export interface ConflictResolution {
  hasConflict: boolean;
  conflictingSelections?: {
    existing: BetSelection;
    new: BetSelection;
    keepSelection: BetSelection;
    rejectSelection: BetSelection;
    reason: string;
  };
}

const CONFLICTING_MARKET_GROUPS: { [key: string]: string[] } = {
  match_result: ['match_winner', 'btts_and_result'],
  btts_result_home: ['match_winner', 'btts_and_result'],
  btts_result_away: ['match_winner', 'btts_and_result'],
  btts_result_draw: ['match_winner', 'btts_and_result'],
};

export function detectConflict(
  existingSelections: BetSelection[],
  newSelection: BetSelection
): ConflictResolution {
  for (const existing of existingSelections) {
    if (existing.sport_type !== newSelection.sport_type) {
      continue;
    }

    if (existing.event_id !== newSelection.event_id) {
      continue;
    }

    if (existing.market_type === newSelection.market_type &&
        existing.selection === newSelection.selection) {
      return {
        hasConflict: true,
        conflictingSelections: {
          existing,
          new: newSelection,
          keepSelection: existing,
          rejectSelection: newSelection,
          reason: 'Duplicate selection already in betslip',
        },
      };
    }

    if (existing.sport_type === 'racing') {
      return {
        hasConflict: true,
        conflictingSelections: {
          existing,
          new: newSelection,
          keepSelection: existing,
          rejectSelection: newSelection,
          reason: 'Cannot have multiple selections from the same race',
        },
      };
    }

    if (isConflictingMarket(existing, newSelection)) {
      const keepSelection = existing.odds >= newSelection.odds ? existing : newSelection;
      const rejectSelection = existing.odds >= newSelection.odds ? newSelection : existing;

      return {
        hasConflict: true,
        conflictingSelections: {
          existing,
          new: newSelection,
          keepSelection,
          rejectSelection,
          reason: `Conflicting markets from same event. Keeping higher odds (${formatFractionalOdds(keepSelection.odds)})`,
        },
      };
    }
  }

  return { hasConflict: false };
}

function isConflictingMarket(selection1: BetSelection, selection2: BetSelection): boolean {
  if (selection1.sport_type === 'racing') {
    return false;
  }

  const { market_type: market1, selection: sel1 } = selection1;
  const { market_type: market2, selection: sel2 } = selection2;

  if (market1 === 'match_winner' && market2 === 'btts_and_result') {
    if (
      (sel1 === 'home' && (sel2 === 'yes_home' || sel2 === 'no_home')) ||
      (sel1 === 'away' && (sel2 === 'yes_away' || sel2 === 'no_away')) ||
      (sel1 === 'draw' && (sel2 === 'yes_draw' || sel2 === 'no_draw'))
    ) {
      return true;
    }
  }

  if (market1 === 'btts_and_result' && market2 === 'match_winner') {
    if (
      (sel2 === 'home' && (sel1 === 'yes_home' || sel1 === 'no_home')) ||
      (sel2 === 'away' && (sel1 === 'yes_away' || sel1 === 'no_away')) ||
      (sel2 === 'draw' && (sel1 === 'yes_draw' || sel1 === 'no_draw'))
    ) {
      return true;
    }
  }

  return false;
}

export function getCompatibleMarkets(marketType: string): string[] {
  switch (marketType) {
    case 'match_winner':
      return ['over_under_2.5', 'both_teams_score'];
    case 'btts_and_result':
      return ['over_under_2.5'];
    case 'over_under_2.5':
      return ['match_winner', 'btts_and_result', 'both_teams_score'];
    case 'both_teams_score':
      return ['match_winner', 'over_under_2.5'];
    default:
      return [];
  }
}

export function formatSelectionName(marketType: string, selection: string): string {
  switch (marketType) {
    case 'match_winner':
      if (selection === 'home') return 'Home Win';
      if (selection === 'away') return 'Away Win';
      if (selection === 'draw') return 'Draw';
      break;

    case 'over_under_2.5':
      if (selection === 'over') return 'Over 2.5 Goals';
      if (selection === 'under') return 'Under 2.5 Goals';
      break;

    case 'both_teams_score':
      if (selection === 'yes') return 'Both Teams Score - Yes';
      if (selection === 'no') return 'Both Teams Score - No';
      break;

    case 'btts_and_result':
      if (selection === 'yes_home') return 'Both Score & Home Win';
      if (selection === 'yes_away') return 'Both Score & Away Win';
      if (selection === 'yes_draw') return 'Both Score & Draw';
      if (selection === 'no_home') return 'Clean Sheet & Home Win';
      if (selection === 'no_away') return 'Clean Sheet & Away Win';
      if (selection === 'no_draw') return 'Clean Sheet & Draw';
      break;
  }

  return selection;
}

export function formatMarketName(marketType: string): string {
  switch (marketType) {
    case 'match_winner':
      return 'Match Winner';
    case 'over_under_2.5':
      return 'Over/Under 2.5';
    case 'both_teams_score':
      return 'Both Teams Score';
    case 'btts_and_result':
      return 'BTTS & Result';
    case 'win':
      return 'Win';
    case 'place':
      return 'Place';
    case 'each_way':
      return 'Each Way';
    default:
      return marketType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
}
