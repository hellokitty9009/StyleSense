/// <reference types="chrome" />
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles, ExternalLink } from 'lucide-react';
import { ExtensionAuth } from '../components/ExtensionAuth';

const Popup = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [productUrl, setProductUrl] = useState('');
  const [currentTabUrl, setCurrentTabUrl] = useState('');

  const checkAuth = () => {
    chrome.storage.local.get(['authSession'], (result) => {
      setIsLoggedIn(!!result.authSession);
    });
  };

  useEffect(() => {
    checkAuth();

    // Get current tab URL
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) {
        setCurrentTabUrl(tabs[0].url);
        if (isSupportedSite(tabs[0].url)) {
          setProductUrl(tabs[0].url);
        }
      }
    });

    // Listen for storage changes
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.authSession) {
        setIsLoggedIn(!!changes.authSession.newValue);
      }
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const isSupportedSite = (url: string) => {
    const supportedDomains = ['myntra.com', 'amazon.in', 'flipkart.com', 'ajio.com', 'nykaa.com', 'everlane.com'];
    return supportedDomains.some(domain => url.includes(domain));
  };

  const handleAnalyze = async () => {
    if (!productUrl) return;
    
    console.log('[Popup] handleAnalyze called with URL:', productUrl);
    
    try {
      // Store the pending URL first
      await chrome.storage.local.set({ pendingAnalysisUrl: productUrl });
      console.log('[Popup] Stored pending analysis URL');
      
      // Get current window and open side panel directly from popup
      const currentWindow = await chrome.windows.getCurrent();
      console.log('[Popup] Current window ID:', currentWindow.id);
      
      if (currentWindow.id) {
        await chrome.sidePanel.open({ windowId: currentWindow.id });
        console.log('[Popup] Side panel opened successfully');
        // Close popup after opening side panel
        window.close();
      }
    } catch (error) {
      console.error('[Popup] Failed to open side panel:', error);
      // Fallback: send to background script
      chrome.runtime.sendMessage({ 
        type: 'ANALYZE_PRODUCT', 
        url: productUrl 
      });
    }
  };

  const handleAuthSuccess = () => {
    checkAuth();
  };

  const isOnSupportedSite = isSupportedSite(currentTabUrl);

  return (
    <div className="w-80 p-4 bg-background text-foreground">
      {!isLoggedIn ? (
        <ExtensionAuth onSuccess={handleAuthSuccess} />
      ) : (
        <>
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-bold">StyleSense Studio</h1>
          </div>

          <div className="space-y-3">
            {isOnSupportedSite ? (
              <>
                <p className="text-sm text-muted-foreground">
                  You're on a supported shopping site! Click below to analyze this product.
                </p>
                <Button onClick={handleAnalyze} className="w-full">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analyze This Product
                </Button>
              </>
            ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Paste a product URL from Myntra, Amazon, Flipkart, AJIO, Nykaa, or Everlane.
              </p>
                <Input
                  placeholder="Paste product URL..."
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                />
                <Button 
                  onClick={handleAnalyze} 
                  className="w-full"
                  disabled={!productUrl}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analyze Product
                </Button>
              </>
            )}

            <Button 
              variant="outline" 
              className="w-full"
              onClick={async () => {
                try {
                  const currentWindow = await chrome.windows.getCurrent();
                  if (currentWindow.id) {
                    await chrome.sidePanel.open({ windowId: currentWindow.id });
                    window.close();
                  }
                } catch (error) {
                  console.error('[Popup] Failed to open side panel:', error);
                  chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' });
                }
              }}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Open Full App
            </Button>
          </div>

          <p className="text-xs text-muted-foreground mt-4 text-center">
            Supported: Myntra, Amazon, Flipkart, AJIO, Nykaa, Everlane
          </p>
        </>
      )}
    </div>
  );
};

export default Popup;
