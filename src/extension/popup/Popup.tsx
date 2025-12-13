/// <reference types="chrome" />
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles, LogIn, ExternalLink } from 'lucide-react';

const Popup = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [productUrl, setProductUrl] = useState('');
  const [currentTabUrl, setCurrentTabUrl] = useState('');

  useEffect(() => {
    // Check auth status from chrome.storage
    chrome.storage.local.get(['authSession'], (result) => {
      setIsLoggedIn(!!result.authSession);
    });

    // Get current tab URL
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) {
        setCurrentTabUrl(tabs[0].url);
        if (isSupportedSite(tabs[0].url)) {
          setProductUrl(tabs[0].url);
        }
      }
    });
  }, []);

  const isSupportedSite = (url: string) => {
    const supportedDomains = ['myntra.com', 'amazon.in', 'flipkart.com', 'ajio.com', 'nykaa.com'];
    return supportedDomains.some(domain => url.includes(domain));
  };

  const handleAnalyze = () => {
    if (productUrl) {
      // Open side panel with the analysis
      chrome.runtime.sendMessage({ 
        type: 'ANALYZE_PRODUCT', 
        url: productUrl 
      });
      chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
    }
  };

  const handleLogin = () => {
    // Open the web app login page in a new tab
    chrome.tabs.create({ url: `${import.meta.env.VITE_SUPABASE_URL?.replace('/rest/v1', '')}/login` });
  };

  const isOnSupportedSite = isSupportedSite(currentTabUrl);

  return (
    <div className="w-80 p-4 bg-background text-foreground">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="h-6 w-6 text-primary" />
        <h1 className="text-lg font-bold">StyleSense Studio</h1>
      </div>

      {!isLoggedIn ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Sign in to analyze products and get personalized fit recommendations.
          </p>
          <Button onClick={handleLogin} className="w-full">
            <LogIn className="h-4 w-4 mr-2" />
            Sign In
          </Button>
        </div>
      ) : (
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
                Paste a product URL from Myntra, Amazon, Flipkart, AJIO, or Nykaa.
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
            onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel/index.html') })}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Open Full App
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-4 text-center">
        Supported: Myntra, Amazon, Flipkart, AJIO, Nykaa
      </p>
    </div>
  );
};

export default Popup;
