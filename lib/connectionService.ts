import { supabase } from './supabase';
import { checkSupabaseConnection, retryWithBackoff } from './networkUtils';

export interface ConnectionStatus {
  isConnected: boolean;
  lastChecked: Date;
  error?: string;
  responseTime?: number;
}

class ConnectionService {
  private status: ConnectionStatus = {
    isConnected: false,
    lastChecked: new Date(),
  };

  private listeners: Set<(status: ConnectionStatus) => void> = new Set();
  private checkInterval?: NodeJS.Timeout;

  async initialize(): Promise<boolean> {
    try {
      const result = await retryWithBackoff(
        async () => {
          const check = await checkSupabaseConnection(
            process.env.EXPO_PUBLIC_SUPABASE_URL || ''
          );

          if (!check.isConnected) {
            throw new Error('Supabase connection failed');
          }

          return check;
        },
        {
          maxRetries: 3,
          initialDelay: 1000,
          maxDelay: 5000,
        }
      );

      this.updateStatus({
        isConnected: true,
        lastChecked: new Date(),
        responseTime: result.responseTime,
      });

      return true;
    } catch (error: any) {
      this.updateStatus({
        isConnected: false,
        lastChecked: new Date(),
        error: error.message || 'Connection failed',
      });

      return false;
    }
  }

  async checkConnection(): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('sports')
        .select('id')
        .limit(1)
        .maybeSingle();

      const isConnected = !error || error.code === 'PGRST116';

      this.updateStatus({
        isConnected,
        lastChecked: new Date(),
        error: error?.message,
      });

      return isConnected;
    } catch (error: any) {
      this.updateStatus({
        isConnected: false,
        lastChecked: new Date(),
        error: error.message || 'Connection check failed',
      });

      return false;
    }
  }

  getStatus(): ConnectionStatus {
    return { ...this.status };
  }

  subscribe(callback: (status: ConnectionStatus) => void): () => void {
    this.listeners.add(callback);
    callback(this.status);

    return () => {
      this.listeners.delete(callback);
    };
  }

  startPeriodicCheck(intervalMs: number = 60000): void {
    this.stopPeriodicCheck();

    this.checkInterval = setInterval(() => {
      this.checkConnection();
    }, intervalMs);
  }

  stopPeriodicCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = undefined;
    }
  }

  private updateStatus(status: ConnectionStatus): void {
    this.status = status;
    this.listeners.forEach(listener => listener(status));
  }
}

export const connectionService = new ConnectionService();
