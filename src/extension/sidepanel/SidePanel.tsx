/// <reference types="chrome" />
import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { Sparkles, Loader2 } from 'lucide-react';

const queryClient = new QueryClient();

const SidePanelContent = () => {
  const [productUrl, setProductUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    // Listen for analysis requests from popup or content script
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'ANALYZE_PRODUCT' && message.url) {
        setProductUrl(message.url);
        setIsAnalyzing(true);
        // TODO: Trigger actual analysis using shared hooks
      }
    });

    // Check if there's a pending analysis URL in storage
    chrome.storage.local.get(['pendingAnalysisUrl'], (result) => {
      if (result.pendingAnalysisUrl) {
        setProductUrl(result.pendingAnalysisUrl as string);
        setIsAnalyzing(true);
        chrome.storage.local.remove(['pendingAnalysisUrl']);
      }
    });
  }, []);

  if (!productUrl) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">StyleSense Studio</h1>
        <p className="text-muted-foreground">
          Click "Analyze This Product" on a supported shopping site to get personalized fit recommendations.
        </p>
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Loader2 className="h-12 w-12 text-primary mb-4 animate-spin" />
        <h1 className="text-xl font-bold text-foreground mb-2">Analyzing Product</h1>
        <p className="text-muted-foreground text-sm break-all max-w-xs">
          {productUrl}
        </p>
      </div>
    );
  }

  // TODO: Display actual analysis results here using shared components
  return (
    <div className="min-h-screen bg-background p-6">
      <h1 className="text-xl font-bold text-foreground mb-4">Analysis Results</h1>
      <p className="text-muted-foreground">Results will appear here...</p>
    </div>
  );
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
