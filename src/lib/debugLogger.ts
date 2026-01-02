/**
 * Debug logger utility for StyleSense
 * Unified logging across extension background, content scripts, side panel, and web app
 */

import { WEB_APP_URL, SUPABASE_URL, IS_EXTENSION, IS_DEV, getExtensionId } from './config';

interface AuthEvent {
  timestamp: string;
  event: string;
  details?: any;
}

// In-memory storage for recent auth events (last 10)
const authEvents: AuthEvent[] = [];
const MAX_AUTH_EVENTS = 10;

/**
 * Log a debug message with context prefix
 */
export const debugLog = (context: string, message: string, data?: any): void => {
  const prefix = `[StyleSense:${context}]`;
  const timestamp = new Date().toISOString();
  
  if (data !== undefined) {
    console.log(`${prefix} ${timestamp} - ${message}`, data);
  } else {
    console.log(`${prefix} ${timestamp} - ${message}`);
  }
};

/**
 * Track an auth-related event
 */
export const trackAuthEvent = (event: string, details?: any): void => {
  const authEvent: AuthEvent = {
    timestamp: new Date().toISOString(),
    event,
    details,
  };
  
  authEvents.push(authEvent);
  
  // Keep only last N events
  if (authEvents.length > MAX_AUTH_EVENTS) {
    authEvents.shift();
  }
  
  debugLog('Auth', `Event: ${event}`, details);
};

/**
 * Get recent auth events
 */
export const getRecentAuthEvents = (): AuthEvent[] => {
  return [...authEvents];
};

/**
 * Get current debug info snapshot
 */
export const getDebugInfo = (): {
  environment: {
    webAppUrl: string;
    supabaseUrl: string;
    currentOrigin: string;
    isExtension: boolean;
    isDev: boolean;
    extensionId: string | null;
  };
  auth: {
    lastEvent: AuthEvent | null;
    recentEvents: AuthEvent[];
  };
} => {
  return {
    environment: {
      webAppUrl: WEB_APP_URL,
      supabaseUrl: SUPABASE_URL,
      currentOrigin: typeof window !== 'undefined' ? window.location.origin : 'N/A',
      isExtension: IS_EXTENSION,
      isDev: IS_DEV,
      extensionId: getExtensionId(),
    },
    auth: {
      lastEvent: authEvents.length > 0 ? authEvents[authEvents.length - 1] : null,
      recentEvents: getRecentAuthEvents(),
    },
  };
};

/**
 * Log current environment info (useful for startup diagnostics)
 */
export const logEnvironmentInfo = (context: string): void => {
  const info = getDebugInfo();
  debugLog(context, 'Environment info:', info.environment);
};
