/// <reference types="chrome" />
import { useState, useEffect, useCallback } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { Sparkles, Loader2, CheckCircle2, AlertCircle, XCircle, ArrowLeft, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const queryClient = new QueryClient();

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
  };
}

const SidePanelContent = () => {
  const [productUrl, setProductUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check auth status
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
      
      if (session) {
        // Fetch user profile
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        
        setUserProfile(profile);
      }
      setLoading(false);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setIsLoggedIn(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const runAnalysis = useCallback(async (url: string) => {
    if (!userProfile) {
      toast.error('Please complete your profile in the web app first');
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);
    
    try {
      // Step 1: Scrape the product page
      setStatus("Scraping product page...");
      
      const { data: scrapeData, error: scrapeError } = await supabase.functions.invoke('scrape-product', {
        body: { productUrl: url }
      });

      if (scrapeError || !scrapeData?.success) {
        throw new Error(scrapeError?.message || 'Failed to scrape product page');
      }

      // Step 2: Analyze with AI
      setStatus("Analyzing with AI...");
      
      const { data: analysisData, error: analysisError } = await supabase.functions.invoke('analyze-product', {
        body: { 
          productData: scrapeData.productData,
          userProfile: userProfile
        }
      });

      if (analysisError || !analysisData?.success) {
        throw new Error(analysisError?.message || 'Failed to analyze product');
      }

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
    } catch (error) {
      console.error('Analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
      setStatus('');
    }
  }, [userProfile]);

  useEffect(() => {
    // Listen for analysis requests from popup or content script
    const messageListener = (message: any) => {
      if (message.type === 'ANALYZE_PRODUCT' && message.url) {
        setProductUrl(message.url);
        if (userProfile) {
          runAnalysis(message.url);
        }
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    // Check if there's a pending analysis URL in storage
    chrome.storage.local.get(['pendingAnalysisUrl'], (result) => {
      if (result.pendingAnalysisUrl) {
        const url = result.pendingAnalysisUrl as string;
        setProductUrl(url);
        chrome.storage.local.remove(['pendingAnalysisUrl']);
        if (userProfile) {
          runAnalysis(url);
        }
      }
    });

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
    }
  };

  const handleReset = () => {
    setProductUrl(null);
    setAnalysis(null);
    setIsAnalyzing(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Sign In Required</h1>
        <p className="text-muted-foreground mb-4">
          Please sign in to analyze products.
        </p>
        <Button onClick={() => chrome.tabs.create({ url: 'https://lcyrekgdtrkavfsfaeew.supabase.co' })}>
          Open StyleSense Web App
        </Button>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">Profile Required</h1>
        <p className="text-muted-foreground mb-4">
          Please complete your style profile in the web app first.
        </p>
      </div>
    );
  }

  if (!productUrl) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Sparkles className="h-12 w-12 text-primary mb-4" />
        <h1 className="text-xl font-bold text-foreground mb-2">StyleSense Studio</h1>
        <p className="text-muted-foreground">
          Click "Analyze Fit" on a supported shopping site to get personalized recommendations.
        </p>
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center">
        <Loader2 className="h-12 w-12 text-primary mb-4 animate-spin" />
        <h1 className="text-xl font-bold text-foreground mb-2">Analyzing Product</h1>
        <p className="text-muted-foreground text-sm mb-2">{status}</p>
        <p className="text-xs text-muted-foreground break-all max-w-xs">
          {productUrl}
        </p>
      </div>
    );
  }

  if (analysis) {
    return (
      <div className="min-h-screen bg-background p-4">
        <Button variant="ghost" size="sm" onClick={handleReset} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Analyze Another
        </Button>

        {/* Product Header */}
        <Card className="p-4 mb-4">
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
        <Card className="p-4 mb-4">
          <h3 className="font-semibold mb-1">Size</h3>
          <p className="text-primary font-medium">{getSizeText()}</p>
          <p className="text-sm text-muted-foreground mt-1">{analysis.size_analysis.summary}</p>
        </Card>

        {/* View Product Button */}
        <Button
          className="w-full"
          onClick={() => window.open(analysis.product_url, '_blank')}
        >
          View Product <ExternalLink className="w-4 h-4 ml-2" />
        </Button>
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
