import { supabase } from './supabase';

export const badgeTracking = {
  async trackLogin(userId: string) {
    try {
      const { error } = await supabase.rpc('update_login_streak', {
        p_user_id: userId,
      });

      if (error) {
        if (error.code !== '42P01') {
          console.error('Error tracking login streak:', error);
        }
      }
    } catch (error) {
      console.error('Error in trackLogin:', error);
    }
  },

  async trackBetWin(userId: string, tokensWon: number, odds: number) {
    try {
      const { error } = await supabase.rpc('process_bet_win', {
        p_user_id: userId,
        p_tokens_won: tokensWon,
        p_odds: odds,
      });

      if (error) {
        console.error('Error tracking bet win:', error);
      }
    } catch (error) {
      console.error('Error in trackBetWin:', error);
    }
  },

  async getUserStats(userId: string) {
    try {
      const { data, error } = await supabase
        .from('user_stats')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error getting user stats:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in getUserStats:', error);
      return null;
    }
  },

  async getNewlyEarnedBadges(userId: string, sinceDate?: Date) {
    try {
      let query = supabase
        .from('user_badges')
        .select('*, badge:badges(*)')
        .eq('user_id', userId)
        .order('earned_at', { ascending: false });

      if (sinceDate) {
        query = query.gte('earned_at', sinceDate.toISOString());
      } else {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        query = query.gte('earned_at', oneDayAgo.toISOString());
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error getting newly earned badges:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in getNewlyEarnedBadges:', error);
      return [];
    }
  },
};
