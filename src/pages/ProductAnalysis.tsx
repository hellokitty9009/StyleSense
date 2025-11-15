import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const ProductAnalysis = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);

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

    setLoading(true);
    
    // TODO: Implement actual analysis with AI
    setTimeout(() => {
      setLoading(false);
      toast({
        title: "Coming Soon!",
        description: "Product analysis feature will be available soon with AI integration."
      });
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/summary")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <ProfileMenu />
        </div>

        <ProgressIndicator currentStep={4} totalSteps={4} color="bg-yellow-500" />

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
                Reading product reviews and specs...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductAnalysis;
