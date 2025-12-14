/// <reference types="chrome" />
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

// Check if we're running in a Chrome extension context
const isExtension = typeof chrome !== 'undefined' && chrome?.storage?.local;

interface ExtensionAuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isLoggedIn: boolean;
}

export const useExtensionAuth = () => {
  const [state, setState] = useState<ExtensionAuthState>({
    user: null,
    session: null,
    loading: true,
    isLoggedIn: false,
  });

  // Sync session to chrome.storage for extension use
  const syncSessionToExtension = useCallback(async (session: Session | null) => {
    if (isExtension) {
      if (session) {
        await chrome.storage.local.set({ authSession: session });
      } else {
        await chrome.storage.local.remove(['authSession']);
      }
    }
  }, []);

  // Get session from chrome.storage (for extension popup/sidepanel)
  const getSessionFromExtension = useCallback(async (): Promise<Session | null> => {
    if (!isExtension) return null;
    
    return new Promise((resolve) => {
      chrome.storage.local.get(['authSession'], (result) => {
        resolve((result.authSession as Session) || null);
      });
    });
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      // First, set up the auth state listener
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (event, session) => {
          setState({
            user: session?.user ?? null,
            session,
            loading: false,
            isLoggedIn: !!session?.user,
          });
          
          // Sync to extension storage
          syncSessionToExtension(session);
        }
      );

      // Then check for existing session
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        setState({
          user: session.user,
          session,
          loading: false,
          isLoggedIn: true,
        });
        syncSessionToExtension(session);
      } else if (isExtension) {
        // In extension context, check chrome.storage for session
        const storedSession = await getSessionFromExtension();
        if (storedSession) {
          // Restore session from storage
          const { data, error } = await supabase.auth.setSession({
            access_token: storedSession.access_token,
            refresh_token: storedSession.refresh_token,
          });
          
          if (data.session) {
            setState({
              user: data.session.user,
              session: data.session,
              loading: false,
              isLoggedIn: true,
            });
          } else {
            setState(prev => ({ ...prev, loading: false }));
          }
        } else {
          setState(prev => ({ ...prev, loading: false }));
        }
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }

      return () => subscription.unsubscribe();
    };

    initAuth();

    // Listen for chrome.storage changes (for cross-context sync)
    if (isExtension) {
      const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
        if (changes.authSession) {
          if (changes.authSession.newValue) {
            const session = changes.authSession.newValue as Session;
            setState({
              user: session.user,
              session,
              loading: false,
              isLoggedIn: true,
            });
          } else {
            setState({
              user: null,
              session: null,
              loading: false,
              isLoggedIn: false,
            });
          }
        }
      };
      chrome.storage.onChanged.addListener(handleStorageChange);
      
      return () => {
        chrome.storage.onChanged.removeListener(handleStorageChange);
      };
    }
  }, [syncSessionToExtension, getSessionFromExtension]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    if (isExtension) {
      await chrome.storage.local.remove(['authSession']);
    }
  }, []);

  return {
    ...state,
    signOut,
    isExtension,
  };
};
