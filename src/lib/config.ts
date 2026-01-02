/**
 * Centralized configuration for StyleSense
 * Single source of truth for URLs and environment detection
 */

// Production URLs
export const WEB_APP_URL = 'https://lcyrekgdtrkavfsfaeew.lovable.app';
export const WEB_APP_LOGIN_PATH = '/login';
export const WEB_APP_LOGIN_URL = `${WEB_APP_URL}${WEB_APP_LOGIN_PATH}`;
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://lcyrekgdtrkavfsfaeew.supabase.co';
export const SUPABASE_PROJECT_ID = 'lcyrekgdtrkavfsfaeew';

// Environment detection
export const IS_EXTENSION = typeof chrome !== 'undefined' && !!chrome?.storage?.local;
export const IS_DEV = import.meta.env.DEV || false;

// Extension ID (populated at runtime if available)
export const getExtensionId = (): string | null => {
  if (typeof chrome !== 'undefined' && chrome?.runtime?.id) {
    return chrome.runtime.id;
  }
  return null;
};

/**
 * Get configuration with chrome.storage overrides (for extension context)
 * Priority: chrome.storage.sync > build-time env > production defaults
 */
export const getConfig = async (): Promise<{
  webAppUrl: string;
  supabaseUrl: string;
  isExtension: boolean;
  isDev: boolean;
  extensionId: string | null;
}> => {
  let webAppUrl = WEB_APP_URL;
  
  // Check for chrome.storage.sync override
  if (IS_EXTENSION && chrome?.storage?.sync) {
    try {
      const result = await chrome.storage.sync.get(['webAppUrlOverride']);
      if (result.webAppUrlOverride && typeof result.webAppUrlOverride === 'string') {
        webAppUrl = result.webAppUrlOverride;
      }
    } catch (e) {
      console.warn('[Config] Failed to get storage override:', e);
    }
  }
  
  return {
    webAppUrl,
    supabaseUrl: SUPABASE_URL,
    isExtension: IS_EXTENSION,
    isDev: IS_DEV,
    extensionId: getExtensionId(),
  };
};

/**
 * Reset URL overrides to production defaults
 */
export const resetToProductionUrls = async (): Promise<void> => {
  if (IS_EXTENSION && chrome?.storage?.sync) {
    await chrome.storage.sync.remove(['webAppUrlOverride']);
  }
};
