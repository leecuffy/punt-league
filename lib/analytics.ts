import { supabase } from './supabase';
import { Platform } from 'react-native';

class AnalyticsService {
  private static instance: AnalyticsService;
  private sessionId: string | null = null;
  private sessionStartTime: Date | null = null;
  private userId: string | null = null;
  private eventQueue: any[] = [];
  private isProcessing = false;

  private constructor() {
    this.initializeSession();
  }

  public static getInstance(): AnalyticsService {
    if (!AnalyticsService.instance) {
      AnalyticsService.instance = new AnalyticsService();
    }
    return AnalyticsService.instance;
  }

  private async initializeSession() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      this.userId = user.id;
      this.sessionId = `${user.id}-${Date.now()}`;
      this.sessionStartTime = new Date();
      await this.startSession();
    }
  }

  public async setUser(userId: string) {
    this.userId = userId;
    this.sessionId = `${userId}-${Date.now()}`;
    this.sessionStartTime = new Date();
    await this.startSession();
  }

  private getAppVersion(): string {
    if (Platform.OS === 'web') {
      return navigator.userAgent || 'web';
    }
    return 'unknown';
  }

  private async startSession() {
    if (!this.userId || !this.sessionId) return;

    try {
      await supabase.from('user_sessions').insert({
        user_id: this.userId,
        session_id: this.sessionId,
        start_time: this.sessionStartTime,
        platform: Platform.OS,
        app_version: this.getAppVersion(),
      });
    } catch (error) {
      console.error('Failed to start session:', error);
    }
  }

  public async endSession() {
    if (!this.sessionId) return;

    try {
      await supabase
        .from('user_sessions')
        .update({ end_time: new Date() })
        .eq('session_id', this.sessionId);
    } catch (error) {
      console.error('Failed to end session:', error);
    }
  }

  public async trackEvent(
    actionType: string,
    screenName?: string,
    metadata?: Record<string, any>
  ) {
    if (!this.userId) return;

    const event = {
      user_id: this.userId,
      action_type: actionType,
      screen_name: screenName,
      metadata: metadata || {},
      timestamp: new Date().toISOString(),
    };

    this.eventQueue.push(event);

    if (this.eventQueue.length >= 10) {
      await this.flushEvents();
    }
  }

  private async flushEvents() {
    if (this.isProcessing || this.eventQueue.length === 0) return;

    this.isProcessing = true;
    const eventsToSend = [...this.eventQueue];
    this.eventQueue = [];

    try {
      await supabase.from('user_activity_log').insert(eventsToSend);
    } catch (error) {
      console.error('Failed to flush events:', error);
      this.eventQueue.unshift(...eventsToSend);
    } finally {
      this.isProcessing = false;
    }
  }

  public async trackScreenView(screenName: string) {
    await this.trackEvent('screen_view', screenName);
  }

  public async trackBetPlaced(betData: any) {
    await this.trackEvent('bet_placed', undefined, betData);
  }

  public async trackAdImpression(
    adUnitId: string,
    adNetwork: string,
    placement: string,
    revenueEstimate: number
  ) {
    if (!this.userId) return;

    try {
      await supabase.from('ad_impressions').insert({
        user_id: this.userId,
        ad_unit_id: adUnitId,
        ad_network: adNetwork,
        placement: placement,
        revenue_estimate: revenueEstimate,
      });
    } catch (error) {
      console.error('Failed to track ad impression:', error);
    }
  }

  public async trackAdClick(impressionId: string, adType: string, revenue: number) {
    if (!this.userId) return;

    try {
      await supabase.from('ad_clicks').insert({
        impression_id: impressionId,
        user_id: this.userId,
        ad_type: adType,
        revenue: revenue,
      });
    } catch (error) {
      console.error('Failed to track ad click:', error);
    }
  }

  public async trackSubscriptionEvent(
    eventType: string,
    planId: string,
    price: number
  ) {
    if (!this.userId) return;

    try {
      await supabase.from('subscription_events').insert({
        user_id: this.userId,
        event_type: eventType,
        plan_id: planId,
        price: price,
      });
    } catch (error) {
      console.error('Failed to track subscription event:', error);
    }
  }

  public async trackAffiliateClick(
    betId: string,
    bookmakerId: string,
    deviceType: string
  ) {
    if (!this.userId) return;

    try {
      const { data } = await supabase
        .from('affiliate_clicks')
        .insert({
          user_id: this.userId,
          bet_id: betId,
          bookmaker_id: bookmakerId,
          device_type: deviceType,
        })
        .select()
        .single();

      return data?.id;
    } catch (error) {
      console.error('Failed to track affiliate click:', error);
    }
  }

  public async trackLeaderboardView(leagueId: string, timeSpent: number) {
    if (!this.userId) return;

    try {
      await supabase.from('leaderboard_engagement').insert({
        user_id: this.userId,
        league_id: leagueId,
        time_spent: timeSpent,
      });
    } catch (error) {
      console.error('Failed to track leaderboard view:', error);
    }
  }

  public async forceFlush() {
    await this.flushEvents();
  }
}

export const analytics = AnalyticsService.getInstance();
