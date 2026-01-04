/// <reference types="chrome" />
// Background service worker

// NOTE: Keep this service worker compatible with classic execution by avoiding ESM imports.
// If the built manifest is treated as non-module, top-level `import ...` would crash the worker.
const WEB_APP_URL = 'https://lcyrekgdtrkavfsfaeew.lovable.app';

console.log('[StyleSense BG] Service worker loaded at:', new Date().toISOString());
console.log('[StyleSense BG] Web App URL:', WEB_APP_URL);

// Handle messages from popup, content scripts, and side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[StyleSense BG] Message received:', message.type, 'from:', sender.tab?.url || sender.origin || 'extension');
  
  if (message.type === 'ANALYZE_PRODUCT') {
    console.log('[StyleSense BG] ANALYZE_PRODUCT - URL:', message.url);
    // Store the URL and open side panel
    chrome.storage.local.set({ pendingAnalysisUrl: message.url }, () => {
      // Helper to open side panel with proper error handling
      const openSidePanel = (windowId: number) => {
        chrome.sidePanel.open({ windowId }).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          console.error('[StyleSense BG] Failed to open side panel:', error);
          sendResponse({ success: false, error: error.message });
        });
      };

      // Get window ID - either from sender tab (content script) or current window (popup)
      if (sender.tab?.windowId) {
        openSidePanel(sender.tab.windowId);
      } else {
        // Message from popup - get current window
        chrome.windows.getCurrent((window) => {
          if (window.id) {
            openSidePanel(window.id);
          } else {
            sendResponse({ success: false, error: 'No window found' });
          }
        });
      }
    });
    return true; // Keep channel open for async response
  }

  // REQUEST_SESSION - deterministic session handshake protocol
  if (message.type === 'REQUEST_SESSION') {
    console.log('[StyleSense BG] REQUEST_SESSION request');
    chrome.storage.local.get(['authSession'], (result) => {
      console.log('[StyleSense BG] Session status:', !!result.authSession);
      sendResponse({ 
        session: result.authSession || null,
        hasSession: !!result.authSession 
      });
    });
    return true;
  }

  if (message.type === 'GET_AUTH_STATUS') {
    console.log('[StyleSense BG] GET_AUTH_STATUS request');
    chrome.storage.local.get(['authSession'], (result) => {
      console.log('[StyleSense BG] Auth status:', !!result.authSession);
      sendResponse({ isLoggedIn: !!result.authSession });
    });
    return true;
  }

  if (message.type === 'SET_AUTH_SESSION') {
    console.log('[StyleSense BG] SET_AUTH_SESSION - storing session');
    chrome.storage.local.set({ authSession: message.session }, () => {
      if (chrome.runtime.lastError) {
        console.error('[StyleSense BG] Failed to store session:', chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        console.log('[StyleSense BG] Session stored successfully');
        sendResponse({ success: true });
      }
    });
    return true;
  }

  if (message.type === 'CLEAR_AUTH_SESSION') {
    console.log('[StyleSense BG] CLEAR_AUTH_SESSION - removing session');
    chrome.storage.local.remove(['authSession'], () => {
      if (chrome.runtime.lastError) {
        console.error('[StyleSense BG] Failed to clear session:', chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        console.log('[StyleSense BG] Session cleared successfully');
        sendResponse({ success: true });
      }
    });
    return true;
  }

  // OPEN_WEB_APP - robust tab opening with window focus
  if (message.type === 'OPEN_WEB_APP') {
    const targetUrl = message.targetUrl || message.url || `${WEB_APP_URL}/login`;
    console.log('[StyleSense BG] OPEN_WEB_APP - targetUrl:', targetUrl);

    // Helper to verify tab was created and focus its window
    const focusTabAndWindow = (tabId: number, windowId: number, method: string) => {
      console.log(`[StyleSense BG] ${method} - Focusing window ${windowId} and tab ${tabId}`);
      
      // Focus the window first
      chrome.windows.update(windowId, { focused: true }, (win) => {
        if (chrome.runtime.lastError) {
          console.error('[StyleSense BG] windows.update error:', chrome.runtime.lastError);
        } else {
          console.log('[StyleSense BG] Window focused:', win?.id, 'focused:', win?.focused);
        }
        
        // Then activate the tab
        chrome.tabs.update(tabId, { active: true }, (tab) => {
          if (chrome.runtime.lastError) {
            console.error('[StyleSense BG] tabs.update error:', chrome.runtime.lastError);
          } else {
            console.log('[StyleSense BG] Tab activated:', tab?.id, 'url:', tab?.url);
          }
          
          // Verify the tab exists and is correct
          chrome.tabs.get(tabId, (verifiedTab) => {
            if (chrome.runtime.lastError) {
              console.error('[StyleSense BG] tabs.get verification failed:', chrome.runtime.lastError);
              sendResponse({ 
                success: false, 
                error: chrome.runtime.lastError.message,
                method,
                tabId,
                windowId
              });
            } else {
              console.log('[StyleSense BG] Tab verified:', verifiedTab?.id, 'url:', verifiedTab?.url, 'active:', verifiedTab?.active);
              sendResponse({ 
                success: true, 
                method,
                tabId: verifiedTab?.id,
                windowId: verifiedTab?.windowId,
                url: verifiedTab?.url,
                active: verifiedTab?.active
              });
            }
          });
        });
      });
    };
    
    // Fallback: create a new focused window if all else fails
    const fallbackCreateWindow = () => {
      console.log('[StyleSense BG] FALLBACK_WINDOW_CREATE - Creating new focused window');
      chrome.windows.create({ url: targetUrl, focused: true, type: 'normal' }, (win) => {
        if (chrome.runtime.lastError || !win) {
          console.error('[StyleSense BG] FALLBACK failed:', chrome.runtime.lastError);
          sendResponse({ success: false, error: chrome.runtime.lastError?.message || 'Window create failed', method: 'fallback-failed' });
        } else {
          console.log('[StyleSense BG] FALLBACK success - window:', win.id, 'tab:', win.tabs?.[0]?.id);
          sendResponse({ 
            success: true, 
            method: 'fallback-window-create',
            tabId: win.tabs?.[0]?.id,
            windowId: win.id
          });
        }
      });
    };
    
    // Step 1: Query for existing tabs matching our web app
    const webAppOrigin = WEB_APP_URL.replace(/\/$/, '');
    console.log('[StyleSense BG] Querying for existing tabs with origin:', webAppOrigin);
    
    chrome.tabs.query({ url: `${webAppOrigin}/*` }, (existingTabs) => {
      if (chrome.runtime.lastError) {
        console.error('[StyleSense BG] tabs.query error:', chrome.runtime.lastError);
      }
      
      console.log('[StyleSense BG] Found existing tabs:', existingTabs?.length || 0);
      
      if (existingTabs && existingTabs.length > 0) {
        // Existing tab found - update it and focus
        const existingTab = existingTabs[0];
        console.log('[StyleSense BG] FOCUSED_EXISTING_TAB - Updating tab:', existingTab.id, 'to:', targetUrl);
        
        chrome.tabs.update(existingTab.id!, { url: targetUrl, active: true }, (updatedTab) => {
          if (chrome.runtime.lastError || !updatedTab) {
            console.error('[StyleSense BG] Failed to update existing tab:', chrome.runtime.lastError);
            // Fall through to create new tab
            createNewTab();
          } else {
            focusTabAndWindow(updatedTab.id!, updatedTab.windowId!, 'FOCUSED_EXISTING_TAB');
          }
        });
      } else {
        // No existing tab - create new one
        createNewTab();
      }
    });
    
    function createNewTab() {
      console.log('[StyleSense BG] CREATED_AND_FOCUSED_TAB - Creating new tab');
      
      chrome.tabs.create({ url: targetUrl, active: true }, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          console.error('[StyleSense BG] tabs.create error:', chrome.runtime.lastError);
          fallbackCreateWindow();
          return;
        }
        
        console.log('[StyleSense BG] Tab created:', tab.id, 'windowId:', tab.windowId);
        
        if (tab.id && tab.windowId) {
          focusTabAndWindow(tab.id, tab.windowId, 'CREATED_AND_FOCUSED_TAB');
        } else {
          fallbackCreateWindow();
        }
      });
    }
    
    return true;
  }

  if (message.type === 'OPEN_SIDE_PANEL') {
    console.log('[StyleSense BG] OPEN_SIDE_PANEL request');
    chrome.windows.getCurrent((window) => {
      if (window.id) {
        console.log('[StyleSense BG] Opening side panel for window:', window.id);
        chrome.sidePanel.open({ windowId: window.id }).then(() => {
          console.log('[StyleSense BG] Side panel opened successfully');
          sendResponse({ success: true });
        }).catch((error) => {
          console.error('[StyleSense BG] Failed to open side panel:', error);
          sendResponse({ success: false, error: error.message });
        });
      } else {
        console.error('[StyleSense BG] No window found');
        sendResponse({ success: false, error: 'No window found' });
      }
    });
    return true;
  }

  return true;
});

// Handle external messages from the web app (for auth sync)
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  console.log('[StyleSense BG] External message received:', message.type, 'from:', sender.origin);
  
  // Validate origin - only allow messages from our web app
  const allowedOrigins = [
    'https://lcyrekgdtrkavfsfaeew.lovable.app',
    'http://localhost:8080', // For local development
    'http://localhost:5173',
  ];
  
  if (!sender.origin || !allowedOrigins.some(origin => sender.origin?.startsWith(origin))) {
    console.warn('[StyleSense BG] Rejected message from unauthorized origin:', sender.origin);
    sendResponse({ success: false, error: 'Unauthorized origin' });
    return;
  }
  
  if (message.type === 'SET_AUTH_SESSION') {
    console.log('[StyleSense BG] External SET_AUTH_SESSION - storing session from web app');
    chrome.storage.local.set({ authSession: message.session }, () => {
      if (chrome.runtime.lastError) {
        console.error('[StyleSense BG] Failed to store session:', chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        console.log('[StyleSense BG] Session from web app stored successfully');
        sendResponse({ success: true });
      }
    });
    return true;
  }
  
  if (message.type === 'GET_AUTH_STATUS') {
    console.log('[StyleSense BG] External GET_AUTH_STATUS request');
    chrome.storage.local.get(['authSession'], (result) => {
      sendResponse({ isLoggedIn: !!result.authSession });
    });
    return true;
  }
  
  if (message.type === 'CLEAR_AUTH_SESSION') {
    console.log('[StyleSense BG] External CLEAR_AUTH_SESSION - clearing session');
    chrome.storage.local.remove(['authSession'], () => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  sendResponse({ success: false, error: 'Unknown message type' });
  return true;
});

// Context menu for quick analysis
chrome.runtime.onInstalled.addListener(() => {
  console.log('[StyleSense BG] Extension installed/updated - creating context menu');
  chrome.contextMenus.create({
    id: 'analyze-product',
    title: 'Analyze with StyleSense',
    contexts: ['page', 'link'],
    documentUrlPatterns: [
      'https://*.myntra.com/*',
      'https://*.amazon.in/*',
      'https://*.flipkart.com/*',
      'https://*.ajio.com/*',
      'https://*.nykaa.com/*',
      'https://*.everlane.com/*',
    ],
  });
  console.log('[StyleSense BG] Context menu created successfully');
});

// Only add listener if contextMenus is available
if (chrome.contextMenus) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'analyze-product') {
      const url = info.linkUrl || info.pageUrl;
      if (url && tab?.windowId) {
        chrome.storage.local.set({ pendingAnalysisUrl: url }, () => {
          chrome.sidePanel.open({ windowId: tab.windowId! });
        });
      }
    }
  });
}

// NOTE: chrome.action.onClicked doesn't fire when default_popup is defined
// The popup handles user interaction instead
// Only add this listener if no popup is defined (guard for safety)
if (chrome.action && chrome.action.onClicked) {
  chrome.action.onClicked.addListener((tab) => {
    if (tab.windowId) {
      chrome.sidePanel.open({ windowId: tab.windowId });
    }
  });
}
