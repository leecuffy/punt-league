import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';

interface UseEventUpdatesOptions {
  enabled?: boolean;
  fixtureIds?: number[];
  raceIds?: string[];
  pollInterval?: number;
}

export function useEventUpdates({
  enabled = true,
  fixtureIds = [],
  raceIds = [],
  pollInterval = 30000,
}: UseEventUpdatesOptions = {}) {
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    if (!enabled) return;

    let pollTimer: ReturnType<typeof setInterval>;
    let appStateSubscription: any;

    const pollUpdates = async () => {
      if (fixtureIds.length > 0) {
        const { data } = await supabase
          .from('soccer_fixtures')
          .select('id, status, home_score, away_score')
          .in('id', fixtureIds)
          .in('status', ['live', 'finished']);

        if (data && data.length > 0) {
          setLastUpdate(new Date());
        }
      }

      if (raceIds.length > 0) {
        const { data } = await supabase
          .from('races')
          .select('id, status')
          .in('id', raceIds)
          .in('status', ['live', 'finished']);

        if (data && data.length > 0) {
          setLastUpdate(new Date());
        }
      }
    };

    const startPolling = () => {
      pollTimer = setInterval(pollUpdates, pollInterval);
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
      }
    };

    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        startPolling();
        pollUpdates();
      } else {
        stopPolling();
      }
    };

    appStateSubscription = AppState.addEventListener('change', handleAppStateChange);

    if (AppState.currentState === 'active') {
      startPolling();
    }

    return () => {
      stopPolling();
      if (appStateSubscription) {
        appStateSubscription.remove();
      }
    };
  }, [enabled, fixtureIds.join(','), raceIds.join(','), pollInterval]);

  return { lastUpdate };
}

export function useSoccerFixtureSubscription(fixtureIds: number[], onUpdate: () => void) {
  useEffect(() => {
    if (fixtureIds.length === 0) return;

    const channel = supabase
      .channel('soccer_fixtures_updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'soccer_fixtures',
          filter: `id=in.(${fixtureIds.join(',')})`,
        },
        (payload) => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [fixtureIds.join(','), onUpdate]);
}

export function useRaceSubscription(raceIds: string[], onUpdate: () => void) {
  useEffect(() => {
    if (raceIds.length === 0) return;

    const channel = supabase
      .channel('races_updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'races',
          filter: `id=in.(${raceIds.join(',')})`,
        },
        (payload) => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [raceIds.join(','), onUpdate]);
}

export function useRaceRunnersSubscription(raceIds: string[], onUpdate: () => void) {
  useEffect(() => {
    if (raceIds.length === 0) return;

    const channel = supabase
      .channel('race_runners_updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'race_runners',
          filter: `race_id=in.(${raceIds.join(',')})`,
        },
        (payload) => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [raceIds.join(','), onUpdate]);
}
