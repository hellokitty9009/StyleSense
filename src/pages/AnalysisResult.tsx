import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { ArrowLeft, CheckCircle2, AlertCircle, XCircle, Ruler, Shirt, Package, Shield, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { SizeAndFitMeter } from "@/components/analysis/SizeAndFitMeter";
import { QualityShieldMeter } from "@/components/analysis/QualityShieldMeter";

interface Analysis {
  id: string;
  product_name: string;
  product_price: number | null;
  product_image_url: string | null;
  product_url: string;
  brand: string | null;
  size_analysis: {
    summary: string;
    runs: 'true_to_size' | 'small' | 'large';
    guidance: string;
    confidence: 'low' | 'medium' | 'high';
  };
  material_quality: {
    summary: string;
    durability: string;
    feel: string;
    confidence: 'low' | 'medium' | 'high';
  };
  fit_analysis: {
    summary: string;
    persona_match: string;
    comfort: string;
    confidence: 'low' | 'medium' | 'high';
  };
  authenticity: {
    summary: string;
    concerns: string[];
    positive_signals: string[];
    confidence: 'low' | 'medium' | 'high';
  };
  final_recommendation: {
    decision: 'purchase' | 'caution' | 'do_not_purchase';
    reasoning: string;
    confidence: 'low' | 'medium' | 'high';
    key_points: string[];
  };
  created_at: string;
}

const AnalysisResult = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalysis = async () => {
      if (!id) {
        toast({
          title: "Error",
          description: "No analysis ID provided",
          variant: "destructive"
        });
        navigate("/product-analysis");
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/login");
        return;
      }

      const { data, error } = await supabase
        .from('product_analyses')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching analysis:', error);
        toast({
          title: "Error",
          description: "Failed to load analysis",
          variant: "destructive"
        });
        navigate("/product-analysis");
        return;
      }

      if (!data) {
        toast({
          title: "Not Found",
          description: "Analysis not found",
          variant: "destructive"
        });
        navigate("/product-analysis");
        return;
      }

      setAnalysis(data as unknown as Analysis);
      setLoading(false);
    };

    fetchAnalysis();
  }, [id, navigate, toast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading analysis...</p>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return null;
  }

  const getDecisionIcon = () => {
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return <CheckCircle2 className="w-6 h-6 text-green-600" />;
      case 'caution': return <AlertCircle className="w-6 h-6 text-yellow-600" />;
      case 'do_not_purchase': return <XCircle className="w-6 h-6 text-red-600" />;
    }
  };

  const getDecisionColor = () => {
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800';
      case 'caution': return 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950 dark:border-yellow-800';
      case 'do_not_purchase': return 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800';
    }
  };

  const getDecisionText = () => {
    switch (analysis.final_recommendation.decision) {
      case 'purchase': return 'Recommended';
      case 'caution': return 'Consider With Caution';
      case 'do_not_purchase': return 'Not Recommended';
    }
  };

  const getSizeBadgeColor = () => {
    switch (analysis.size_analysis.runs) {
      case 'true_to_size': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'small': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'large': return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
    }
  };

  const getSizeText = () => {
    switch (analysis.size_analysis.runs) {
      case 'true_to_size': return 'True to Size';
      case 'small': return 'Runs Small';
      case 'large': return 'Runs Large';
    }
  };

  const getConfidenceBadge = (confidence: string) => {
    const colors = {
      high: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      low: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
    };
    return <Badge className={`${colors[confidence as keyof typeof colors]} ml-2`}>{confidence} confidence</Badge>;
  };

  // Calculate Size and Fit score
  const calculateSizeAndFitScore = () => {
    let score = 50; // Base score
    
    // Confidence contributes 40 points
    const confidenceScores = { high: 40, medium: 25, low: 10 };
    score += confidenceScores[analysis.size_analysis.confidence as keyof typeof confidenceScores] || 0;
    
    // True to size is better
    if (analysis.size_analysis.runs === 'true_to_size') {
      score += 20;
    } else {
      score += 10;
    }
    
    // Fit analysis confidence contributes
    score += (confidenceScores[analysis.fit_analysis.confidence as keyof typeof confidenceScores] || 0) * 0.5;
    
    return Math.min(Math.round(score), 100);
  };

  // Calculate Quality and Authenticity score
  const calculateQualityScore = () => {
    let score = 50; // Base score
    
    // Material quality confidence contributes 30 points
    const confidenceScores = { high: 30, medium: 20, low: 10 };
    score += confidenceScores[analysis.material_quality.confidence as keyof typeof confidenceScores] || 0;
    
    // Authenticity confidence contributes 30 points
    score += confidenceScores[analysis.authenticity.confidence as keyof typeof confidenceScores] || 0;
    
    // Positive signals vs concerns
    const positiveCount = analysis.authenticity.positive_signals.length;
    const concernCount = analysis.authenticity.concerns.length;
    
    if (positiveCount > concernCount) {
      score += 15;
    } else if (positiveCount === concernCount && positiveCount > 0) {
      score += 5;
    } else if (concernCount > positiveCount) {
      score -= 10;
    }
    
    return Math.min(Math.max(Math.round(score), 0), 100);
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate("/product-analysis")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Analyze Another
          </Button>
          <ProfileMenu />
        </div>

        {/* Product Header */}
        <Card className="p-6 mb-6">
          <div className="flex gap-6">
            {analysis.product_image_url && (
              <img 
                src={analysis.product_image_url} 
                alt={analysis.product_name}
                className="w-32 h-32 object-cover rounded-lg"
              />
            )}
            <div className="flex-1">
              <h1 className="text-2xl font-bold mb-2">{analysis.product_name}</h1>
              {analysis.brand && (
                <p className="text-muted-foreground mb-2">by {analysis.brand}</p>
              )}
              {analysis.product_price && (
                <p className="text-xl font-semibold mb-3">₹{analysis.product_price.toLocaleString()}</p>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(analysis.product_url, '_blank')}
              >
                View Product <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </Card>

        {/* Final Recommendation - Prominent */}
        <Card className={`p-8 mb-6 ${getDecisionColor()}`}>
          <div className="flex items-start gap-4">
            {getDecisionIcon()}
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">{getDecisionText()}</h2>
              {getConfidenceBadge(analysis.final_recommendation.confidence)}
              <p className="text-lg mt-4 mb-4">{analysis.final_recommendation.reasoning}</p>
              <div className="space-y-2">
                {analysis.final_recommendation.key_points.map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <p>{point}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Size and Fit Analysis */}
        <Card className="p-6 mb-6">
          <div className="flex items-start gap-4">
            <div className="flex gap-2">
              <Ruler className="w-6 h-6 text-primary mt-1" />
              <Shirt className="w-6 h-6 text-primary mt-1" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-semibold mb-4">Size and Fit Analysis</h3>
              
              {/* Speedometer Meter */}
              <div className="flex justify-center mb-6">
                <SizeAndFitMeter score={calculateSizeAndFitScore()} />
              </div>
              
              <div className="flex items-center gap-2 mb-3">
                <Badge className={getSizeBadgeColor()}>{getSizeText()}</Badge>
                {getConfidenceBadge(analysis.size_analysis.confidence)}
              </div>
              
              <p className="mb-3">{analysis.size_analysis.summary}</p>
              <p className="mb-4">{analysis.fit_analysis.summary}</p>
              
              <div className="space-y-3">
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Sizing Guidance:</p>
                  <p className="text-sm">{analysis.size_analysis.guidance}</p>
                </div>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Match for Your Profile:</p>
                  <p className="text-sm">{analysis.fit_analysis.persona_match}</p>
                </div>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Comfort:</p>
                  <p className="text-sm">{analysis.fit_analysis.comfort}</p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Material Quality and Authenticity Check */}
        <Card className="p-6 mb-6">
          <div className="flex items-start gap-4">
            <div className="flex gap-2">
              <Package className="w-6 h-6 text-primary mt-1" />
              <Shield className="w-6 h-6 text-primary mt-1" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-semibold mb-4">Material Quality and Authenticity Check</h3>
              
              {/* Shield Meter */}
              <div className="flex justify-center mb-6">
                <QualityShieldMeter score={calculateQualityScore()} />
              </div>
              
              <div className="flex items-center gap-2 mb-3">
                {getConfidenceBadge(analysis.material_quality.confidence)}
              </div>
              
              <p className="mb-3">{analysis.material_quality.summary}</p>
              <p className="mb-4">{analysis.authenticity.summary}</p>
              
              <div className="space-y-3 mb-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-muted p-4 rounded-lg">
                    <p className="font-medium text-sm mb-1">Feel & Comfort:</p>
                    <p className="text-sm">{analysis.material_quality.feel}</p>
                  </div>
                  <div className="bg-muted p-4 rounded-lg">
                    <p className="font-medium text-sm mb-1">Durability:</p>
                    <p className="text-sm">{analysis.material_quality.durability}</p>
                  </div>
                </div>
              </div>
              
              {analysis.authenticity.positive_signals.length > 0 && (
                <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg mb-3">
                  <p className="font-medium text-sm mb-2 text-green-800 dark:text-green-200">✓ Positive Signals:</p>
                  <ul className="space-y-1">
                    {analysis.authenticity.positive_signals.map((signal, idx) => (
                      <li key={idx} className="text-sm text-green-700 dark:text-green-300">• {signal}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {analysis.authenticity.concerns.length > 0 && (
                <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg">
                  <p className="font-medium text-sm mb-2 text-red-800 dark:text-red-200">⚠ Concerns:</p>
                  <ul className="space-y-1">
                    {analysis.authenticity.concerns.map((concern, idx) => (
                      <li key={idx} className="text-sm text-red-700 dark:text-red-300">• {concern}</li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.authenticity.concerns.length === 0 && analysis.authenticity.positive_signals.length === 0 && (
                <div className="bg-muted p-4 rounded-lg text-center">
                  <p className="text-sm text-muted-foreground">No specific concerns or signals identified</p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center">
          <Button onClick={() => navigate("/product-analysis")} size="lg">
            Analyze Another Product
          </Button>
          <Button onClick={() => navigate("/summary")} variant="outline" size="lg">
            Back to Profile
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AnalysisResult;
