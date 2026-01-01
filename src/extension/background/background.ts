/// <reference types="chrome" />
// Background service worker

console.log('[StyleSense BG] Service worker loaded at:', new Date().toISOString());

// Handle messages from popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[StyleSense BG] Message received:', message.type, 'from:', sender.tab?.url || 'popup');
  if (message.type === 'ANALYZE_PRODUCT') {
    console.log('[StyleSense BG] ANALYZE_PRODUCT - URL:', message.url);
    // Store the URL and open side panel
    chrome.storage.local.set({ pendingAnalysisUrl: message.url }, () => {
      // Helper to open side panel with proper error handling
      const openSidePanel = (windowId: number) => {
        chrome.sidePanel.open({ windowId }).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          console.error('Failed to open side panel:', error);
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

  if (message.type === 'GET_AUTH_STATUS') {
    console.log('[StyleSense BG] GET_AUTH_STATUS request');
    chrome.storage.local.get(['authSession'], (result) => {
      console.log('[StyleSense BG] Auth status:', !!result.authSession);
      sendResponse({ isLoggedIn: !!result.authSession });
    });
    return true; // Keep channel open for async response
  }

  if (message.type === 'SET_AUTH_SESSION') {
    console.log('[StyleSense BG] SET_AUTH_SESSION - storing session');
    chrome.storage.local.set({ authSession: message.session }, () => {
      console.log('[StyleSense BG] Session stored successfully');
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'CLEAR_AUTH_SESSION') {
    console.log('[StyleSense BG] CLEAR_AUTH_SESSION - removing session');
    chrome.storage.local.remove(['authSession'], () => {
      console.log('[StyleSense BG] Session cleared successfully');
      sendResponse({ success: true });
    });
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
