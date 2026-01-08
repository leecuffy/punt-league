import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BetSelection, detectConflict } from '../lib/conflictResolution';

interface OddsUpdate {
  event_id: string | number;
  market_type: string;
  selection: string;
  old_odds: number;
  new_odds: number;
  timestamp: number;
}

interface BetConfirmation {
  betId: string;
  betReference: string;
  betType: string;
  stake: number;
  odds: number;
  potentialReturn: number;
  legCount?: number;
}

interface BetslipContextType {
  selections: BetSelection[];
  combinedOdds: number;
  potentialReturn: number;
  stake: number;
  isExpanded: boolean;
  isRefreshingOdds: boolean;
  oddsUpdates: OddsUpdate[];
  lastRefreshed: number | null;
  betConfirmation: BetConfirmation | null;
  isConfirmed: boolean;
  addSelection: (selection: BetSelection) => { success: boolean; message?: string };
  removeSelection: (eventId: string | number, marketType: string, selection: string) => void;
  clearAll: () => void;
  setStake: (amount: number) => void;
  toggleExpanded: () => void;
  setExpanded: (value: boolean) => void;
  refreshOdds: () => Promise<void>;
  acknowledgeOddsChanges: () => void;
  setBetConfirmation: (confirmation: BetConfirmation) => void;
  clearBetConfirmation: () => void;
  reuseSelections: () => void;
}

const BetslipContext = createContext<BetslipContextType | undefined>(undefined);

const BETSLIP_STORAGE_KEY = '@betslip_selections';
const BETSLIP_STAKE_KEY = '@betslip_stake';

export function BetslipProvider({ children }: { children: ReactNode }) {
  const [selections, setSelections] = useState<BetSelection[]>([]);
  const [stake, setStakeState] = useState<number>(10);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isRefreshingOdds, setIsRefreshingOdds] = useState<boolean>(false);
  const [oddsUpdates, setOddsUpdates] = useState<OddsUpdate[]>([]);
  const [lastRefreshed, setLastRefreshed] = useState<number | null>(null);
  const [betConfirmation, setBetConfirmationState] = useState<BetConfirmation | null>(null);
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);

  useEffect(() => {
    loadBetslip();
  }, []);

  useEffect(() => {
    saveBetslip();
  }, [selections, stake]);

  useEffect(() => {
    console.log('[BetslipContext] isConfirmed state changed to:', isConfirmed);
  }, [isConfirmed]);

  useEffect(() => {
    console.log('[BetslipContext] betConfirmation state changed to:', betConfirmation);
  }, [betConfirmation]);

  useEffect(() => {
    console.log('[BetslipContext] isExpanded state changed to:', isExpanded);
    console.trace('[BetslipContext] Stack trace for isExpanded change');
  }, [isExpanded]);

  const loadBetslip = async () => {
    try {
      const [savedSelections, savedStake] = await Promise.all([
        AsyncStorage.getItem(BETSLIP_STORAGE_KEY),
        AsyncStorage.getItem(BETSLIP_STAKE_KEY),
      ]);

      if (savedSelections) {
        const parsed: BetSelection[] = JSON.parse(savedSelections);

        // Clean up invalid racing selections (missing runner_id)
        const validSelections = parsed.filter(sel => {
          if (sel.sport_type === 'racing' && !sel.runner_id) {
            console.warn('[Betslip] Removing invalid racing selection without runner_id:', sel.event_name);
            return false;
          }
          return true;
        });

        setSelections(validSelections);
      }

      if (savedStake) {
        setStakeState(parseFloat(savedStake));
      }
    } catch (error) {
      console.error('Error loading betslip:', error);
    }
  };

  const saveBetslip = async () => {
    try {
      await Promise.all([
        AsyncStorage.setItem(BETSLIP_STORAGE_KEY, JSON.stringify(selections)),
        AsyncStorage.setItem(BETSLIP_STAKE_KEY, stake.toString()),
      ]);
    } catch (error) {
      console.error('Error saving betslip:', error);
    }
  };

  const addSelection = (newSelection: BetSelection): { success: boolean; message?: string } => {
    const conflict = detectConflict(selections, newSelection);

    if (conflict.hasConflict && conflict.conflictingSelections) {
      const { keepSelection, rejectSelection, reason } = conflict.conflictingSelections;

      if (rejectSelection === newSelection) {
        return {
          success: false,
          message: reason,
        };
      }

      setSelections(prev =>
        prev
          .filter(s =>
            !(s.event_id === keepSelection.event_id &&
              s.market_type === keepSelection.market_type &&
              s.selection === keepSelection.selection)
          )
          .concat(newSelection)
      );

      return {
        success: true,
        message: `Replaced lower odds selection. ${reason}`,
      };
    }

    if (selections.length >= 20) {
      return {
        success: false,
        message: 'Maximum 20 selections allowed per accumulator',
      };
    }

    setSelections(prev => [...prev, { ...newSelection, added_timestamp: Date.now() }]);
    return { success: true };
  };

  const removeSelection = (eventId: string | number, marketType: string, selection: string) => {
    setSelections(prev =>
      prev.filter(
        s => !(s.event_id === eventId && s.market_type === marketType && s.selection === selection)
      )
    );
  };

  const clearAll = () => {
    setSelections([]);
    setOddsUpdates([]);
  };

  const setStake = (amount: number) => {
    setStakeState(Math.max(0, amount));
  };

  const toggleExpanded = () => {
    console.log('[BetslipContext] toggleExpanded called, current state:', isExpanded);
    console.trace('[BetslipContext] Stack trace for toggleExpanded');
    setIsExpanded(prev => !prev);
  };

  const setExpanded = (value: boolean) => {
    console.log('[BetslipContext] setExpanded called with value:', value);
    console.trace('[BetslipContext] Stack trace for setExpanded');
    setIsExpanded(value);
  };

  const refreshOdds = async () => {
    if (selections.length === 0 || isRefreshingOdds) return;

    setIsRefreshingOdds(true);

    try {
      const soccerFixtures = selections
        .filter(s => s.sport_type === 'soccer')
        .map(s => s.event_id);

      const raceIds = selections
        .filter(s => s.sport_type === 'racing')
        .map(s => s.event_id);

      const updates: OddsUpdate[] = [];

      if (soccerFixtures.length > 0) {
        const response = await fetch(
          `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/bulk-update-odds`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify({
              sport: 'soccer',
              fixture_ids: soccerFixtures,
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          if (data.updated_odds) {
            for (const selection of selections.filter(s => s.sport_type === 'soccer')) {
              const updatedOdd = data.updated_odds.find(
                (o: any) =>
                  o.fixture_id === selection.event_id &&
                  o.market_type === selection.market_type &&
                  o.selection === selection.selection
              );

              if (updatedOdd && updatedOdd.odds !== selection.odds) {
                updates.push({
                  event_id: selection.event_id,
                  market_type: selection.market_type,
                  selection: selection.selection,
                  old_odds: selection.odds,
                  new_odds: updatedOdd.odds,
                  timestamp: Date.now(),
                });
              }
            }
          }
        }
      }

      if (updates.length > 0) {
        setOddsUpdates(updates);
        setSelections(prev =>
          prev.map(selection => {
            const update = updates.find(
              u =>
                u.event_id === selection.event_id &&
                u.market_type === selection.market_type &&
                u.selection === selection.selection
            );
            return update ? { ...selection, odds: update.new_odds } : selection;
          })
        );
      }

      setLastRefreshed(Date.now());
    } catch (error: any) {
      if (error?.message !== 'Network request failed') {
        console.error('Error refreshing odds:', error);
      }
    } finally {
      setIsRefreshingOdds(false);
    }
  };

  const acknowledgeOddsChanges = () => {
    setOddsUpdates([]);
  };

  const setBetConfirmation = (confirmation: BetConfirmation) => {
    console.log('[BetslipContext] setBetConfirmation called with:', confirmation);
    console.log('[BetslipContext] Setting confirmation state...');
    setBetConfirmationState(confirmation);
    console.log('[BetslipContext] Setting isConfirmed to true...');
    setIsConfirmed(true);
    console.log('[BetslipContext] State update calls completed');
  };

  const clearBetConfirmation = () => {
    setBetConfirmationState(null);
    setIsConfirmed(false);
    setSelections([]);
    setOddsUpdates([]);
  };

  const reuseSelections = () => {
    setBetConfirmationState(null);
    setIsConfirmed(false);
  };

  const combinedOdds = selections.reduce((acc, sel) => acc * sel.odds, 1);
  const potentialReturn = stake * combinedOdds;

  return (
    <BetslipContext.Provider
      value={{
        selections,
        combinedOdds,
        potentialReturn,
        stake,
        isExpanded,
        isRefreshingOdds,
        oddsUpdates,
        lastRefreshed,
        betConfirmation,
        isConfirmed,
        addSelection,
        removeSelection,
        clearAll,
        setStake,
        toggleExpanded,
        setExpanded,
        refreshOdds,
        acknowledgeOddsChanges,
        setBetConfirmation,
        clearBetConfirmation,
        reuseSelections,
      }}
    >
      {children}
    </BetslipContext.Provider>
  );
}

export function useBetslip() {
  const context = useContext(BetslipContext);
  if (context === undefined) {
    throw new Error('useBetslip must be used within a BetslipProvider');
  }
  return context;
}
