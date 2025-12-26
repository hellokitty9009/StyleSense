/// <reference types="chrome" />
// Background service worker

// Handle messages from popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'ANALYZE_PRODUCT') {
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
    chrome.storage.local.get(['authSession'], (result) => {
      sendResponse({ isLoggedIn: !!result.authSession });
    });
    return true; // Keep channel open for async response
  }

  if (message.type === 'SET_AUTH_SESSION') {
    chrome.storage.local.set({ authSession: message.session }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'CLEAR_AUTH_SESSION') {
    chrome.storage.local.remove(['authSession'], () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'OPEN_SIDE_PANEL') {
    chrome.windows.getCurrent((window) => {
      if (window.id) {
        chrome.sidePanel.open({ windowId: window.id }).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          console.error('Failed to open side panel:', error);
          sendResponse({ success: false, error: error.message });
        });
      } else {
        sendResponse({ success: false, error: 'No window found' });
      }
    });
    return true;
  }

  return true;
});

// Context menu for quick analysis
chrome.runtime.onInstalled.addListener(() => {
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
