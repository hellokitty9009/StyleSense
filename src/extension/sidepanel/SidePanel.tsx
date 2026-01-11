/// <reference types="chrome" />
import { useState, useEffect, useCallback, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { Sparkles, Loader2, CheckCircle2, AlertCircle, XCircle, ArrowLeft, ExternalLink, ChevronDown, ChevronUp, Bug, MessageCircle, Send, X, Store } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { IS_DEV, WEB_APP_LOGIN_PATH, WEB_APP_URL } from '@/lib/config';
import { debugLog, trackAuthEvent, getDebugInfo, logEnvironmentInfo } from '@/lib/debugLogger';

const queryClient = new QueryClient();

// Site detection utility
const getSiteInfo = (url: string | null): { name: string; color: string; bgColor: string } | null => {
  if (!url) return null;
  
  const urlLower = url.toLowerCase();
  
  if (urlLower.includes('myntra.com')) {
    return { name: 'Myntra', color: 'text-pink-700 dark:text-pink-400', bgColor: 'bg-pink-100 dark:bg-pink-900/40' };
  }
  if (urlLower.includes('flipkart.com')) {
    return { name: 'Flipkart', color: 'text-blue-700 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/40' };
  }
  if (urlLower.includes('amazon.in') || urlLower.includes('amazon.com')) {
    return { name: 'Amazon', color: 'text-orange-700 dark:text-orange-400', bgColor: 'bg-orange-100 dark:bg-orange-900/40' };
  }
  if (urlLower.includes('ajio.com')) {
    return { name: 'AJIO', color: 'text-purple-700 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900/40' };
  }
  if (urlLower.includes('nykaa.com') || urlLower.includes('nykaafashion.com')) {
    return { name: 'Nykaa', color: 'text-rose-700 dark:text-rose-400', bgColor: 'bg-rose-100 dark:bg-rose-900/40' };
  }
  if (urlLower.includes('everlane.com')) {
    return { name: 'Everlane', color: 'text-stone-700 dark:text-stone-400', bgColor: 'bg-stone-100 dark:bg-stone-900/40' };
  }
  
  return { name: 'Shopping Site', color: 'text-gray-700 dark:text-gray-400', bgColor: 'bg-gray-100 dark:bg-gray-900/40' };
};

// Site Badge Component
const SiteBadge = ({ url }: { url: string | null }) => {
  const siteInfo = getSiteInfo(url);
  
  if (!siteInfo) return null;
  
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${siteInfo.bgColor} ${siteInfo.color}`}>
      <Store className="w-3 h-3" />
      {siteInfo.name}
    </span>
  );
};

interface Analysis {
  id: string;
  product_name: string;
  product_price: number | null;
  product_image_url: string | null;
  product_url: string;
  brand: string | null;
  final_recommendation: {
    decision: 'purchase' | 'caution' | 'do_not_purchase';
    key_points: string[];
  };
  size_analysis: {
    runs: 'true_to_size' | 'small' | 'large';
    summary: string;
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  material_quality: {
    assessment?: 'high' | 'medium' | 'low';
    summary: string;
    durability?: string;
    feel?: string;
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  fit_analysis: {
    assessment?: 'good_fit' | 'acceptable_fit' | 'poor_fit';
    summary: string;
    persona_match?: string;
    comfort?: string;
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  authenticity: {
    assessment?: 'verified' | 'likely_authentic' | 'questionable';
    summary: string;
    concerns?: string[];
    positive_signals?: string[];
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
}

// Debug Panel Component with diagnostics and copy functionality
const DebugPanel = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [debugInfo, setDebugInfo] = useState(getDebugInfo());
  const [authSession, setAuthSession] = useState<any>(null);
  const [windowDiagnostics, setWindowDiagnostics] = useState<any>(null);

  useEffect(() => {
    // Refresh debug info periodically
    const interval = setInterval(() => {
      setDebugInfo(getDebugInfo());
    }, 2000);

    // Get auth session from storage
    if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
      chrome.storage.local.get(['authSession'], (result) => {
        if (result.authSession) {
          const session = result.authSession as { 
            user?: { id?: string }; 
            expires_at?: string; 
            access_token?: string 
          };
          setAuthSession({
            userId: session.user?.id,
            expiresAt: session.expires_at,
            hasAccessToken: !!session.access_token,
          });
        }
      });
    }

    return () => clearInterval(interval);
  }, []);

  const runDiagnostics = () => {
    if (typeof chrome === 'undefined' || !chrome?.windows?.getCurrent) {
      setWindowDiagnostics({ error: 'Chrome APIs not available' });
      return;
    }

    const diagnostics: any = { timestamp: new Date().toISOString() };
    
    // Get current window
    chrome.windows.getCurrent({}, (currentWindow) => {
      diagnostics.currentWindow = {
        id: currentWindow.id,
        focused: currentWindow.focused,
        type: currentWindow.type,
        state: currentWindow.state
      };
      
      // Get all windows
      chrome.windows.getAll({}, (allWindows) => {
        diagnostics.allWindows = allWindows.map(w => ({
          id: w.id,
          focused: w.focused,
          type: w.type
        }));
        
        // Query for web app tabs
        const webAppOrigin = WEB_APP_URL.replace(/\/$/, '');
        chrome.tabs.query({ url: `${webAppOrigin}/*` }, (tabs) => {
          diagnostics.webAppTabs = tabs.map(t => ({
            id: t.id,
            windowId: t.windowId,
            url: t.url,
            active: t.active
          }));
          
          setWindowDiagnostics(diagnostics);
          console.log('[StyleSense] Diagnostics:', diagnostics);
        });
      });
    });
  };

  const copyDebugLog = () => {
    const log = {
      timestamp: new Date().toISOString(),
      environment: debugInfo.environment,
      authSession,
      recentEvents: debugInfo.auth.recentEvents,
      windowDiagnostics
    };
    
    navigator.clipboard.writeText(JSON.stringify(log, null, 2))
      .then(() => toast.success('Debug log copied!'))
      .catch(() => toast.error('Failed to copy'));
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-muted/95 border-t text-xs">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-2 flex items-center justify-center gap-1 hover:bg-muted"
      >
        <Bug className="w-3 h-3" />
        Debug
        {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
      </button>
      
      {isOpen && (
        <div className="p-3 max-h-64 overflow-auto space-y-2">
          <div className="flex gap-2 mb-2">
            <Button size="sm" variant="outline" onClick={runDiagnostics} className="text-xs h-6">
              Run Diagnostics
            </Button>
            <Button size="sm" variant="outline" onClick={copyDebugLog} className="text-xs h-6">
              Copy Debug Log
            </Button>
          </div>
          
          <div>
            <strong>Environment:</strong>
            <pre className="text-[10px] bg-background p-1 rounded mt-1 overflow-x-auto">
              {JSON.stringify(debugInfo.environment, null, 2)}
            </pre>
          </div>
          
          {authSession && (
            <div>
              <strong>Auth Session:</strong>
              <pre className="text-[10px] bg-background p-1 rounded mt-1 overflow-x-auto">
                {JSON.stringify(authSession, null, 2)}
              </pre>
            </div>
          )}
          
          {windowDiagnostics && (
            <div>
              <strong>Window Diagnostics:</strong>
              <pre className="text-[10px] bg-background p-1 rounded mt-1 overflow-x-auto">
                {JSON.stringify(windowDiagnostics, null, 2)}
              </pre>
            </div>
          )}
          
          <div>
            <strong>Recent Auth Events ({debugInfo.auth.recentEvents.length}):</strong>
            <pre className="text-[10px] bg-background p-1 rounded mt-1 overflow-x-auto">
              {debugInfo.auth.recentEvents.length > 0 
                ? JSON.stringify(debugInfo.auth.recentEvents.slice(-5), null, 2)
                : 'No events yet'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper utilities to open the web app reliably across contexts
const getIsIframe = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    // Cross-origin access throws; treat as embedded.
    return true;
  }
};

const getHasChromeTabs = (): boolean => {
  if (typeof window === 'undefined') return false;

  // Guard against `window.chrome` existing on normal websites.
  return (
    typeof chrome !== 'undefined' &&
    window.location.protocol === 'chrome-extension:' &&
    !!chrome?.tabs?.create
  );
};

const buildWebAppUrl = (path: string, source: string): string => {
  const base = WEB_APP_URL.replace(/\/$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`);
  url.searchParams.set('source', source);
  return url.toString();
};

// Helper function to open web app - ONLY uses background message for reliability
const openWebApp = (path: string = WEB_APP_LOGIN_PATH, source: string = 'sidepanel') => {
  const targetUrl = buildWebAppUrl(path, source);
  const isIframe = getIsIframe();
  const isExtensionPage = typeof window !== 'undefined' && window.location.protocol === 'chrome-extension:';
  const canRuntimeMessage = typeof chrome !== 'undefined' && !!chrome?.runtime?.sendMessage;

  const isSameOrigin = (() => {
    try {
      return new URL(targetUrl).origin === window.location.origin;
    } catch {
      return false;
    }
  })();

  console.log('[StyleSense] openWebApp called', { 
    isIframe, 
    isExtensionPage,
    canRuntimeMessage,
    isSameOrigin,
    targetUrl 
  });
  
  trackAuthEvent('OPEN_WEB_APP_ATTEMPT', { 
    isIframe, 
    isExtensionPage, 
    canRuntimeMessage,
    isSameOrigin,
    targetUrl 
  });

  // In iframe: navigate top window
  if (isIframe) {
    console.log('[StyleSense] Navigating top window');
    try {
      window.top!.location.href = targetUrl;
    } catch {
      window.location.href = targetUrl;
    }
    return;
  }

  // Same origin: just navigate
  if (isSameOrigin) {
    console.log('[StyleSense] Same origin - using location.assign');
    window.location.assign(targetUrl);
    return;
  }

  // Extension page: ALWAYS use background message (no direct chrome.tabs.create!)
  if (isExtensionPage && canRuntimeMessage) {
    console.log('[StyleSense] Extension page - sending OPEN_WEB_APP to background');
    toast('Opening StyleSense web app…');
    
    chrome.runtime.sendMessage({ type: 'OPEN_WEB_APP', url: targetUrl }, (response) => {
      console.log('[StyleSense] OPEN_WEB_APP response:', response);
      
      if (chrome.runtime.lastError) {
        console.error('[StyleSense] sendMessage error:', chrome.runtime.lastError);
        trackAuthEvent('OPEN_WEB_APP_FAILED', { 
          via: 'bg-message-error', 
          error: chrome.runtime.lastError.message 
        });
        toast.error('Failed to open web app. Please try again.');
        return;
      }

      if (!response?.success) {
        console.error('[StyleSense] Background returned failure:', response);
        trackAuthEvent('OPEN_WEB_APP_FAILED', { 
          via: 'bg-response-failed', 
          error: response?.error || 'Unknown error',
          response 
        });
        toast.error(response?.error || 'Failed to open web app');
        return;
      }

      // Success!
      console.log('[StyleSense] OPEN_WEB_APP success:', response);
      trackAuthEvent('OPEN_WEB_APP_OPENED', { 
        method: response.method,
        tabId: response.tabId,
        windowId: response.windowId,
        url: response.url,
        active: response.active
      });
      toast.success('Web app opened!');
    });
    return;
  }

  // Fallback for non-extension contexts
  console.log('[StyleSense] Fallback - using location.assign');
  window.location.assign(targetUrl);
};

const SidePanelContent = () => {
  const [productUrl, setProductUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [productData, setProductData] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Track pending URL that needs to be analyzed after auth completes
  const pendingUrlRef = useRef<string | null>(null);
  const hasInitializedRef = useRef(false);

  // Step 1: Initialize auth using REQUEST_SESSION protocol
  useEffect(() => {
    logEnvironmentInfo('SidePanel');
    
    const initializeAuth = async () => {
      debugLog('SidePanel', 'Initializing auth...');
      trackAuthEvent('INIT_START');
      
      try {
        // Use REQUEST_SESSION protocol for deterministic auth handshake
        if (typeof chrome !== 'undefined' && chrome?.runtime?.sendMessage) {
          debugLog('SidePanel', 'Requesting session from background...');
          
          chrome.runtime.sendMessage({ type: 'REQUEST_SESSION' }, async (response) => {
            if (chrome.runtime.lastError) {
              debugLog('SidePanel', 'REQUEST_SESSION failed', chrome.runtime.lastError);
              trackAuthEvent('SESSION_REQUEST_FAILED', chrome.runtime.lastError);
            } else if (response?.session) {
              debugLog('SidePanel', 'Got session from background, syncing to Supabase...');
              trackAuthEvent('SESSION_RECEIVED', { userId: response.session.user?.id });
              
              const storedSession = response.session;
              if (storedSession.access_token && storedSession.refresh_token) {
                const { data, error } = await supabase.auth.setSession({
                  access_token: storedSession.access_token,
                  refresh_token: storedSession.refresh_token,
                });
                
                if (error) {
                  debugLog('SidePanel', 'Failed to set session', error);
                  trackAuthEvent('SESSION_SYNC_FAILED', error);
                  // Clear invalid session
                  chrome.runtime.sendMessage({ type: 'CLEAR_AUTH_SESSION' });
                } else if (data.session) {
                  debugLog('SidePanel', 'Session synced successfully');
                  trackAuthEvent('SESSION_SYNCED', { userId: data.session.user.id });
                }
              }
            } else {
              debugLog('SidePanel', 'No session in storage');
              trackAuthEvent('NO_SESSION');
            }
            
            // Now check the actual session state
            await checkAndSetSession();
          });
        } else {
          // Non-extension context
          await checkAndSetSession();
        }
      } catch (error) {
        debugLog('SidePanel', 'Auth initialization error', error);
        trackAuthEvent('INIT_ERROR', error);
        setLoading(false);
        hasInitializedRef.current = true;
      }
    };

    const checkAndSetSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      debugLog('SidePanel', 'Session check:', !!session);
      trackAuthEvent('SESSION_CHECK', { hasSession: !!session, userId: session?.user?.id });
      
      setIsLoggedIn(!!session);
      
      if (session) {
        // Fetch user profile
        debugLog('SidePanel', 'Fetching user profile...');
        const { data: profile, error: profileError } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        
        if (profileError) {
          debugLog('SidePanel', 'Profile fetch error', profileError);
        } else {
          debugLog('SidePanel', 'Profile loaded:', !!profile);
          setUserProfile(profile);
        }
      }
      
      setLoading(false);
      hasInitializedRef.current = true;
    };

    initializeAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      debugLog('SidePanel', 'Auth state changed:', event);
      trackAuthEvent('AUTH_STATE_CHANGE', { event, userId: session?.user?.id });
      setIsLoggedIn(!!session);
      
      if (!session) {
        setUserProfile(null);
      }
    });

    // Listen for storage changes (auth synced from web app)
    if (typeof chrome !== 'undefined' && chrome?.storage?.onChanged) {
      const storageListener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
        if (areaName === 'local' && changes.authSession) {
          debugLog('SidePanel', 'Auth session changed in storage');
          trackAuthEvent('STORAGE_AUTH_CHANGED', { hasNewValue: !!changes.authSession.newValue });
          
          if (changes.authSession.newValue) {
            // Re-initialize auth with new session
            initializeAuth();
          } else {
            setIsLoggedIn(false);
            setUserProfile(null);
          }
        }
      };
      
      chrome.storage.onChanged.addListener(storageListener);
      
      return () => {
        subscription.unsubscribe();
        chrome.storage.onChanged.removeListener(storageListener);
      };
    }

    return () => subscription.unsubscribe();
  }, []);

  // Analysis function
  const runAnalysis = useCallback(async (url: string) => {
    if (!userProfile) {
      debugLog('SidePanel', 'Cannot run analysis - no user profile');
      toast.error('Please complete your profile in the web app first');
      return;
    }

    debugLog('SidePanel', 'Starting analysis for:', url);
    setIsAnalyzing(true);
    setAnalysis(null);
    setError(null);
    
    try {
      // Step 1: Scrape the product page
      setStatus("Scraping product page...");
      debugLog('SidePanel', 'Calling scrape-product...');
      
      const { data: scrapeData, error: scrapeError } = await supabase.functions.invoke('scrape-product', {
        body: { productUrl: url }
      });

      if (scrapeError) {
        debugLog('SidePanel', 'Scrape error', scrapeError);
        throw new Error(scrapeError.message || 'Failed to scrape product page');
      }
      
      if (!scrapeData?.success) {
        debugLog('SidePanel', 'Scrape failed', scrapeData);
        throw new Error(scrapeData?.error || 'Failed to scrape product page');
      }

      debugLog('SidePanel', 'Scrape successful, product:', scrapeData.productData?.name);
      setProductData(scrapeData.productData);
      // Step 2: Analyze with AI
      setStatus("Analyzing with AI...");
      debugLog('SidePanel', 'Calling analyze-product...');
      
      const { data: analysisData, error: analysisError } = await supabase.functions.invoke('analyze-product', {
        body: { 
          productData: scrapeData.productData,
          userProfile: userProfile
        }
      });

      if (analysisError) {
        debugLog('SidePanel', 'Analysis error', analysisError);
        throw new Error(analysisError.message || 'Failed to analyze product');
      }
      
      if (!analysisData?.success) {
        debugLog('SidePanel', 'Analysis failed', analysisData);
        throw new Error(analysisData?.error || 'Failed to analyze product');
      }

      debugLog('SidePanel', 'Analysis complete, id:', analysisData.id);

      // Fetch the saved analysis
      const { data: savedAnalysis } = await supabase
        .from('product_analyses')
        .select('*')
        .eq('id', analysisData.id)
        .maybeSingle();

      if (savedAnalysis) {
        setAnalysis(savedAnalysis as unknown as Analysis);
      }

      toast.success('Analysis complete!');
    } catch (err) {
      debugLog('SidePanel', 'Analysis error', err);
      const errorMessage = err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsAnalyzing(false);
      setStatus('');
    }
  }, [userProfile]);

  // Step 2: Check for pending URL after profile is loaded
  useEffect(() => {
    if (!hasInitializedRef.current || loading) return;
    if (!userProfile) return;
    
    // Check if we have a pending URL to analyze
    if (pendingUrlRef.current) {
      debugLog('SidePanel', 'Processing pending URL:', pendingUrlRef.current);
      const url = pendingUrlRef.current;
      pendingUrlRef.current = null;
      runAnalysis(url);
      return;
    }
    
    // Check chrome storage for pending URL
    if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
      chrome.storage.local.get(['pendingAnalysisUrl'], (result) => {
        if (result.pendingAnalysisUrl) {
          debugLog('SidePanel', 'Found pending URL in storage:', result.pendingAnalysisUrl);
          const url = result.pendingAnalysisUrl as string;
          setProductUrl(url);
          chrome.storage.local.remove(['pendingAnalysisUrl']);
          runAnalysis(url);
        }
      });
    }
  }, [userProfile, loading, runAnalysis]);

  // Step 3: Listen for incoming analysis requests
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome?.runtime?.onMessage) return;
    
    const messageListener = (message: any, _sender: any, sendResponse: (response?: any) => void) => {
      debugLog('SidePanel', 'Received message:', message.type);
      
      if (message.type === 'ANALYZE_PRODUCT' && message.url) {
        setProductUrl(message.url);
        
        if (userProfile) {
          // Profile ready, analyze immediately
          runAnalysis(message.url);
        } else {
          // Store for later when profile loads
          debugLog('SidePanel', 'Profile not ready, storing URL for later');
          pendingUrlRef.current = message.url;
        }
        
        sendResponse({ success: true });
      }
      
      return true; // Keep channel open for async
    };

    chrome.runtime.onMessage.addListener(messageListener);
    debugLog('SidePanel', 'Message listener registered');

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, [userProfile, runAnalysis]);

  const getDecisionIcon = () => {
    if (!analysis) return null;
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return <CheckCircle2 className="w-8 h-8 text-green-600" />;
      case 'caution': return <AlertCircle className="w-8 h-8 text-yellow-600" />;
      case 'do_not_purchase': return <XCircle className="w-8 h-8 text-red-600" />;
    }
  };

  const getDecisionColor = () => {
    if (!analysis) return '';
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800';
      case 'caution': return 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950 dark:border-yellow-800';
      case 'do_not_purchase': return 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800';
    }
  };

  const getDecisionText = () => {
    if (!analysis) return '';
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return 'Recommended';
      case 'caution': return 'Consider With Caution';
      case 'do_not_purchase': return 'Not Recommended';
    }
  };

  const getSizeText = () => {
    if (!analysis) return '';
    switch (analysis.size_analysis.runs) {
      case 'true_to_size': return 'True to Size';
      case 'small': return 'Runs Small';
      case 'large': return 'Runs Large';
      default: return 'Unknown';
    }
  };

  const getMaterialText = () => {
    if (!analysis?.material_quality) return '';
    switch (analysis.material_quality.assessment) {
      case 'high': return 'High Quality';
      case 'medium': return 'Medium Quality';
      case 'low': return 'Low Quality';
      default: return 'Unknown';
    }
  };

  const getFitText = () => {
    if (!analysis?.fit_analysis) return '';
    switch (analysis.fit_analysis.assessment) {
      case 'good_fit': return 'Good Fit';
      case 'acceptable_fit': return 'Acceptable Fit';
      case 'poor_fit': return 'Poor Fit';
      default: return 'Unknown';
    }
  };

  const getAuthenticityText = () => {
    if (!analysis?.authenticity) return '';
    switch (analysis.authenticity.assessment) {
      case 'verified': return 'Verified Authentic';
      case 'likely_authentic': return 'Likely Authentic';
      case 'questionable': return 'Questionable';
      default: return 'Unknown';
    }
  };

  // Confidence Badge Component matching web app styling
  const ConfidenceBadge = ({ confidence }: { confidence: 'low' | 'medium' | 'high' }) => {
    const getConfidenceStyles = () => {
      switch (confidence) {
        case 'high':
          return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
        case 'medium':
          return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
        case 'low':
          return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      }
    };

    return (
      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${getConfidenceStyles()}`}>
        {confidence} confidence
      </span>
    );
  };

  // Collapsible Analysis Card Component for displaying detailed evidence
  const AnalysisCard = ({ 
    title, 
    mainText, 
    summary, 
    why, 
    detailedEvidence, 
    concerns, 
    positiveSignals,
    confidence
  }: { 
    title: string;
    mainText: string;
    summary?: string;
    why?: string;
    detailedEvidence?: string[];
    concerns?: string[];
    positiveSignals?: string[];
    confidence?: 'low' | 'medium' | 'high';
  }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const hasDetails = (detailedEvidence && detailedEvidence.length > 0) || 
                       (concerns && concerns.length > 0) || 
                       (positiveSignals && positiveSignals.length > 0) ||
                       why;
    const evidenceCount = (detailedEvidence?.length || 0) + 
                          (concerns?.length || 0) + 
                          (positiveSignals?.length || 0);

    return (
      <Card className="p-4 mb-3">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold">{title}</h3>
          {confidence && <ConfidenceBadge confidence={confidence} />}
        </div>
        <p className="text-primary font-medium">{mainText}</p>
        {summary && <p className="text-sm text-muted-foreground mt-1">{summary}</p>}
        
        {hasDetails && (
          <div className="mt-2">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <span>
                View Details
                {evidenceCount > 0 && ` (${evidenceCount} point${evidenceCount !== 1 ? 's' : ''})`}
              </span>
              {isExpanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
            
            {isExpanded && (
              <div className="mt-2 space-y-2">
                {why && (
                  <div className="bg-muted p-2 rounded text-xs">
                    <p className="font-medium mb-1">Why:</p>
                    <p>{why}</p>
                  </div>
                )}
                
                {detailedEvidence && detailedEvidence.length > 0 && (
                  <div className="bg-muted p-2 rounded text-xs">
                    <p className="font-medium mb-1">Evidence:</p>
                    <ul className="space-y-1">
                      {detailedEvidence.map((evidence, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-primary">•</span>
                          <span>{evidence}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {positiveSignals && positiveSignals.length > 0 && (
                  <div className="bg-green-500/10 p-2 rounded text-xs">
                    <p className="font-medium mb-1 text-green-600">Positive Signals:</p>
                    <ul className="space-y-1">
                      {positiveSignals.map((signal, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-green-600">✓</span>
                          <span>{signal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {concerns && concerns.length > 0 && (
                  <div className="bg-destructive/10 p-2 rounded text-xs">
                    <p className="font-medium mb-1 text-destructive">Concerns:</p>
                    <ul className="space-y-1">
                      {concerns.map((concern, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-destructive">!</span>
                          <span>{concern}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  // Product Chat Component
  interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
  }

  const ProductChat = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const hasLoadedHistory = useRef(false);

    const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
      scrollToBottom();
    }, [messages]);

    useEffect(() => {
      if (isOpen && inputRef.current) {
        inputRef.current.focus();
      }
    }, [isOpen]);

    // Load chat history when opening chat for a product
    useEffect(() => {
      if (isOpen && productUrl && !hasLoadedHistory.current) {
        loadChatHistory();
      }
    }, [isOpen, productUrl]);

    const loadChatHistory = async () => {
      if (!productUrl) return;
      
      setIsLoadingHistory(true);
      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select('role, content')
          .eq('product_url', productUrl)
          .order('created_at', { ascending: true });

        if (error) {
          console.error('Error loading chat history:', error);
          return;
        }

        if (data && data.length > 0) {
          setMessages(data.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })));
          hasLoadedHistory.current = true;
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    const saveChatMessage = async (role: 'user' | 'assistant', content: string) => {
      if (!productUrl) return;
      
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        await supabase.from('chat_messages').insert({
          user_id: user.id,
          product_url: productUrl,
          role,
          content
        });
      } catch (err) {
        console.error('Failed to save message:', err);
      }
    };

    const sendMessage = async (messageText?: string) => {
      const textToSend = messageText || input.trim();
      if (!textToSend || isLoading) return;

      const userMessage: ChatMessage = { role: 'user', content: textToSend };
      setMessages(prev => [...prev, userMessage]);
      setInput('');
      setIsLoading(true);

      // Save user message to database
      await saveChatMessage('user', userMessage.content);

      let assistantContent = '';

      try {
        // Get the current session to use the user's access token (not the anon key)
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError || !session?.access_token) {
          console.error('[ProductChat] No valid session for chat:', sessionError);
          throw new Error('Please log in to use the chat feature');
        }

        console.log('[ProductChat] Sending chat request with user token');
        
        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/product-chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            messages: [...messages, userMessage].map(m => ({ role: m.role, content: m.content })),
            productData: productData,
            userProfile: userProfile,
            analysisResult: analysis,
          }),
        });

        if (!response.ok) {
          let errorMessage = 'Failed to get response';
          try {
            const errorData = await response.json();
            errorMessage = errorData.error || errorMessage;
          } catch {
            // Response might not be JSON
            errorMessage = `Server error (${response.status})`;
          }
          console.error('[ProductChat] API error:', response.status, errorMessage);
          throw new Error(errorMessage);
        }

        if (!response.body) throw new Error('No response body');

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        // Add empty assistant message
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          let newlineIndex: number;
          while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, newlineIndex).trim();
            buffer = buffer.slice(newlineIndex + 1);

            if (line.startsWith(':') || line === '') continue;
            if (!line.startsWith('data: ')) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') break;

            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                assistantContent += content;
                setMessages(prev => {
                  const updated = [...prev];
                  if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
                    updated[updated.length - 1] = { role: 'assistant', content: assistantContent };
                  }
                  return updated;
                });
              }
            } catch {
              // Incomplete JSON, continue
            }
          }
        }

        // Save assistant response to database after streaming completes
        if (assistantContent) {
          await saveChatMessage('assistant', assistantContent);
        }
      } catch (error) {
        console.error('[ProductChat] Chat error:', error);
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`
        }]);
        toast.error(error instanceof Error ? error.message : 'Chat failed');
      } finally {
        setIsLoading(false);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    };

    const suggestedQuestions = [
      "Is this worth the price?",
      "Will this fit me well?",
      "How's the quality?",
    ];

    if (!isOpen) {
      return (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 rounded-full w-12 h-12 shadow-lg"
          size="icon"
        >
          <MessageCircle className="w-5 h-5" />
        </Button>
      );
    }

    return (
      <div className="fixed bottom-16 left-2 right-2 bg-background border rounded-lg shadow-xl flex flex-col max-h-[60vh] z-50">
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Ask about this product</span>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 text-xs px-2"
                onClick={async () => {
                  if (productUrl) {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user) {
                      await supabase.from('chat_messages').delete().eq('product_url', productUrl).eq('user_id', user.id);
                    }
                  }
                  setMessages([]);
                  hasLoadedHistory.current = true; // Prevent reloading
                }}
              >
                Clear
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsOpen(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[150px]">
          {isLoadingHistory ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              <span className="text-xs text-muted-foreground ml-2">Loading chat history...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground text-center mb-3">
                Ask me anything about this product!
              </p>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {suggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => sendMessage(q)}
                    disabled={isLoading}
                    className="text-xs bg-muted hover:bg-muted/80 px-2 py-1 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  }`}
                >
                  {msg.content || (isLoading && idx === messages.length - 1 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : '')}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-2 border-t flex gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            disabled={isLoading}
            className="flex-1 text-sm h-9"
          />
          <Button 
            size="icon" 
            className="h-9 w-9" 
            onClick={() => sendMessage()} 
            disabled={!input.trim() || isLoading}
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    );
  };

  const handleReset = () => {
    setProductUrl(null);
    setAnalysis(null);
    setProductData(null);
    setIsAnalyzing(false);
    setError(null);
  };

  const handleRetry = () => {
    if (productUrl) {
      setError(null);
      runAnalysis(productUrl);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground mt-2">Loading...</p>
        <DebugPanel />
      </div>
    );
  }

  if (!isLoggedIn) {
    const targetUrl = buildWebAppUrl(WEB_APP_LOGIN_PATH, 'sidepanel');
    const isIframe = getIsIframe();
    const hasChromeTabs = getHasChromeTabs();

    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Sign In Required</h1>
        <p className="text-muted-foreground mb-4">
          Please sign in via the extension popup or web app.
        </p>

        <Button asChild>
          <a
            href={targetUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              const iframe = getIsIframe();
              const tabs = getHasChromeTabs();

              const sameOrigin = (() => {
                try {
                  return new URL(targetUrl).origin === window.location.origin;
                } catch {
                  return false;
                }
              })();

              // Always log the click into the Debug panel event list.
              trackAuthEvent('OPEN_WEB_APP_CLICK', {
                isIframe: iframe,
                hasChromeTabs: tabs,
                sameOrigin,
                targetUrl,
              });

              // If we’re embedded, in extension UI, or already on the web app origin,
              // we must navigate deterministically (don’t rely on popups).
              if (iframe || tabs || sameOrigin) {
                e.preventDefault();
                openWebApp(WEB_APP_LOGIN_PATH, 'sidepanel');
              }
              // Otherwise, allow the anchor default (new tab) behavior.
            }}
          >
            Open StyleSense Web App
          </a>
        </Button>

        {IS_DEV && (
          <p className="mt-3 text-xs text-muted-foreground break-all max-w-xs">
            debug: iframe={String(isIframe)} | chromeTabs={String(hasChromeTabs)} | url={targetUrl}
          </p>
        )}

        <DebugPanel />
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Profile Required</h1>
        <p className="text-muted-foreground mb-4">
          Please complete your style profile in the web app first.
        </p>
        <Button onClick={() => openWebApp('/', 'sidepanel')}>
          Complete Profile
        </Button>
        <DebugPanel />
      </div>
    );
  }

  if (!productUrl) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">StyleSense Studio</h1>
        <p className="text-muted-foreground">
          Click "Analyze Fit" on a supported shopping site to get personalized recommendations.
        </p>
        <DebugPanel />
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <Loader2 className="h-12 w-12 text-primary mb-4 animate-spin" />
        <h1 className="text-xl font-bold text-foreground mb-2">Analyzing Product</h1>
        <p className="text-muted-foreground text-sm mb-2">{status}</p>
        <p className="text-xs text-muted-foreground break-all max-w-xs">
          {productUrl}
        </p>
        <DebugPanel />
      </div>
    );
  }

  // Error state with retry button
  if (error && !isAnalyzing) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center pb-16">
        <XCircle className="h-12 w-12 text-destructive mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Analysis Failed</h1>
        <p className="text-muted-foreground text-sm mb-4 max-w-xs">
          {error}
        </p>
        <div className="flex gap-2">
          <Button onClick={handleRetry}>
            Try Again
          </Button>
          <Button variant="outline" onClick={handleReset}>
            Cancel
          </Button>
        </div>
        {productUrl && (
          <p className="text-xs text-muted-foreground break-all max-w-xs mt-4">
            {productUrl}
          </p>
        )}
        <DebugPanel />
      </div>
    );
  }

  if (analysis) {
    return (
      <div className="min-h-screen bg-background p-4 pb-16">
        <Button variant="ghost" size="sm" onClick={handleReset} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Analyze Another
        </Button>

        {/* Product Header */}
        <Card className="p-4 mb-4">
          <div className="flex justify-between items-start mb-3">
            <SiteBadge url={productUrl} />
          </div>
          <div className="flex gap-4">
            {analysis.product_image_url && (
              <img 
                src={analysis.product_image_url} 
                alt={analysis.product_name}
                className="w-20 h-20 object-cover rounded-lg"
              />
            )}
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold truncate">{analysis.product_name}</h1>
              {analysis.brand && (
                <p className="text-sm text-muted-foreground">by {analysis.brand}</p>
              )}
              {analysis.product_price && (
                <p className="text-lg font-semibold">₹{analysis.product_price.toLocaleString()}</p>
              )}
            </div>
          </div>
        </Card>

        {/* Decision Card */}
        <Card className={`p-4 mb-4 ${getDecisionColor()}`}>
          <div className="flex items-start gap-3">
            {getDecisionIcon()}
            <div className="flex-1">
              <h2 className="text-lg font-bold mb-2">{getDecisionText()}</h2>
              <div className="space-y-1">
                {analysis.final_recommendation.key_points.slice(0, 3).map((point, idx) => (
                  <p key={idx} className="text-sm">• {point}</p>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Size Info */}
        <AnalysisCard
          title="Size"
          mainText={getSizeText()}
          summary={analysis.size_analysis?.summary}
          why={analysis.size_analysis?.why}
          detailedEvidence={analysis.size_analysis?.detailed_evidence}
          confidence={analysis.size_analysis?.confidence}
        />

        {/* Material Quality */}
        {analysis.material_quality && (
          <AnalysisCard
            title="Material"
            mainText={getMaterialText()}
            summary={analysis.material_quality.summary}
            why={analysis.material_quality.why}
            detailedEvidence={analysis.material_quality.detailed_evidence}
            confidence={analysis.material_quality.confidence}
          />
        )}

        {/* Fit Analysis */}
        {analysis.fit_analysis && (
          <AnalysisCard
            title="Fit"
            mainText={getFitText()}
            summary={analysis.fit_analysis.summary}
            why={analysis.fit_analysis.why}
            detailedEvidence={analysis.fit_analysis.detailed_evidence}
            confidence={analysis.fit_analysis.confidence}
          />
        )}

        {/* Authenticity */}
        {analysis.authenticity && (
          <AnalysisCard
            title="Authenticity"
            mainText={getAuthenticityText()}
            summary={analysis.authenticity.summary}
            why={analysis.authenticity.why}
            detailedEvidence={analysis.authenticity.detailed_evidence}
            concerns={analysis.authenticity.concerns}
            positiveSignals={analysis.authenticity.positive_signals}
            confidence={analysis.authenticity.confidence}
          />
        )}

        {/* View Product Button */}
        <Button
          className="w-full mb-16"
          onClick={() => window.open(analysis.product_url, '_blank')}
        >
          View Product <ExternalLink className="w-4 h-4 ml-2" />
        </Button>
        
        {/* Product Chat */}
        <ProductChat />
        
        <DebugPanel />
      </div>
    );
  }

  return null;
};

const SidePanel = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <SidePanelContent />
      <Toaster />
    </QueryClientProvider>
  );
};

export default SidePanel;
