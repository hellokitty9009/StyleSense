import { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const ProductAnalysis = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [userProfile, setUserProfile] = useState<any>(null);
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/login");
        return;
      }

      // Set username from email (before @ symbol)
      const email = user.email || '';
      const username = email.split('@')[0];
      setUserName(username);

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!profile) {
        toast({
          title: "Profile Required",
          description: "Please complete your profile first",
          variant: "destructive"
        });
        navigate("/");
        return;
      }

      setUserProfile(profile);
    };

    fetchProfile();
  }, [navigate, toast]);

  const handleAnalyze = async () => {
    if (!url) {
      toast({
        title: "URL Required",
        description: "Please enter a product URL to analyze",
        variant: "destructive"
      });
      return;
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid product URL",
        variant: "destructive"
      });
      return;
    }

    if (!userProfile) {
      toast({
        title: "Profile Required",
        description: "Please complete your profile first",
        variant: "destructive"
      });
      navigate("/");
      return;
    }

    setLoading(true);
    
    try {
      // Step 1: Scrape the product page
      setStatus("Scraping product page...");
      console.log('Calling scrape-product function...');
      
      const { data: scrapeData, error: scrapeError } = await supabase.functions.invoke('scrape-product', {
        body: { productUrl: url }
      });

      if (scrapeError) {
        console.error('Scrape error:', scrapeError);
        throw new Error(scrapeError.message || 'Failed to scrape product page');
      }

      if (!scrapeData?.success || !scrapeData?.productData) {
        throw new Error('Failed to extract product data');
      }

      console.log('Product scraped successfully:', scrapeData.productData.name);

      // Step 2: Analyze with AI
      setStatus("Analyzing with AI...");
      console.log('Calling analyze-product function...');
      
      const { data: analysisData, error: analysisError } = await supabase.functions.invoke('analyze-product', {
        body: { 
          productData: scrapeData.productData,
          userProfile: userProfile
        }
      });

      if (analysisError) {
        console.error('Analysis error:', analysisError);
        
        // Handle specific error codes
        if (analysisError.message?.includes('429') || analysisError.message?.includes('Too many requests')) {
          throw new Error('Too many requests. Please try again in a few minutes.');
        }
        
        if (analysisError.message?.includes('402') || analysisError.message?.includes('credits')) {
          throw new Error('You have run out of AI credits. Please add credits to continue.');
        }
        
        throw new Error(analysisError.message || 'Failed to analyze product');
      }

      if (!analysisData?.success || !analysisData?.id) {
        throw new Error('Analysis failed to save');
      }

      console.log('Analysis completed successfully:', analysisData.id);

      toast({
        title: "Analysis Complete!",
        description: "Your product analysis is ready"
      });

      // Navigate to results page
      navigate(`/analysis-result/${analysisData.id}`);
      
    } catch (error) {
      console.error('Error during analysis:', error);
      toast({
        title: "Analysis Failed",
        description: error instanceof Error ? error.message : "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
      setStatus("");
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <Button variant="ghost" onClick={() => navigate("/analyze")}>
            <Sparkles className="w-4 h-4 mr-2" />
            Ask StyleSense
          </Button>
          <div className="flex items-center gap-4">
            {userName && (
              <p className="text-sm text-muted-foreground">
                Welcome, <span className="font-medium text-foreground">{userName}</span>
              </p>
            )}
            <ProfileMenu />
          </div>
        </div>

        <h1 className="text-4xl font-bold mb-2">Let's Analyze Your Product</h1>
        <p className="text-muted-foreground mb-8">
          I'll analyze reviews, FAQs, and specs to recommend the right size, assess quality, and tell you if it's worth buying
        </p>

        <div className="bg-card border rounded-lg p-8 space-y-6">
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Paste product URL here..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1"
              />
              <Button onClick={handleAnalyze} disabled={loading} size="lg">
                {loading ? "Analyzing..." : "Analyze"}
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t">
            <p className="text-sm text-muted-foreground mb-2">Supports:</p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Amazon, Flipkart, Myntra</li>
              <li>• Ajio, Nykaa Fashion</li>
              <li>• Brand websites (Zara, H&M, etc.)</li>
            </ul>
          </div>

          {loading && (
            <div className="pt-4 space-y-2">
              <div className="h-2 bg-primary/20 rounded-full overflow-hidden">
                <div className="h-full bg-primary animate-pulse w-1/2" />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                {status || "Processing..."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductAnalysis;
