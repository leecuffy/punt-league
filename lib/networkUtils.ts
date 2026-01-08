import { Platform } from 'react-native';

export interface NetworkCheckResult {
  isConnected: boolean;
  hasInternet: boolean;
  responseTime?: number;
}

export async function checkSupabaseConnection(
  supabaseUrl: string,
  timeout: number = 10000
): Promise<NetworkCheckResult> {
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      },
    });

    clearTimeout(timeoutId);
    const responseTime = Date.now() - startTime;

    return {
      isConnected: response.status === 200 || response.status === 401,
      hasInternet: true,
      responseTime,
    };
  } catch (error: any) {
    const responseTime = Date.now() - startTime;

    if (error.name === 'AbortError') {
      return {
        isConnected: false,
        hasInternet: false,
        responseTime,
      };
    }

    return {
      isConnected: false,
      hasInternet: false,
    };
  }
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    backoffMultiplier?: number;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    backoffMultiplier = 2,
  } = options;

  let lastError: Error | undefined;
  let delay = initialDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delay));
        delay = Math.min(delay * backoffMultiplier, maxDelay);
      }
    }
  }

  throw lastError;
}

export function isNetworkError(error: any): boolean {
  if (!error) return false;

  const errorString = error.toString().toLowerCase();
  const errorMessage = error.message?.toLowerCase() || '';

  const networkErrorPatterns = [
    'network request failed',
    'fetch failed',
    'timeout',
    'aborterror',
    'connection',
    'econnrefused',
    'enotfound',
    'etimedout',
  ];

  return networkErrorPatterns.some(
    pattern => errorString.includes(pattern) || errorMessage.includes(pattern)
  );
}
