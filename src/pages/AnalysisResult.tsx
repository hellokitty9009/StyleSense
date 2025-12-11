import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { ArrowLeft, CheckCircle2, AlertCircle, XCircle, Ruler, Shirt, Package, Shield, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { FlashCard } from "@/components/analysis/FlashCard";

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
    why?: string;
    guidance?: string; // backward compat
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  material_quality: {
    summary: string;
    durability: string;
    feel: string;
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  fit_analysis: {
    summary: string;
    persona_match: string;
    comfort: string;
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  authenticity: {
    summary: string;
    concerns: string[];
    positive_signals: string[];
    why?: string;
    data_quality?: 'solid' | 'sparse';
    confidence: 'low' | 'medium' | 'high';
    detailed_evidence?: string[];
  };
  final_recommendation: {
    decision: 'purchase' | 'caution' | 'do_not_purchase';
    reasoning?: string; // backward compat
    confidence?: 'low' | 'medium' | 'high'; // backward compat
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
      case 'purchase': return <CheckCircle2 className="w-8 h-8 text-green-600" />;
      case 'caution': return <AlertCircle className="w-8 h-8 text-yellow-600" />;
      case 'do_not_purchase': return <XCircle className="w-8 h-8 text-red-600" />;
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

  const getSizeText = () => {
    switch (analysis.size_analysis.runs) {
      case 'true_to_size': return 'True to Size';
      case 'small': return 'Runs Small';
      case 'large': return 'Runs Large';
    }
  };

  // Helper to get "why" with backward compatibility
  const getSizeWhy = () => analysis.size_analysis.why || analysis.size_analysis.guidance || analysis.size_analysis.summary;
  const getMaterialWhy = () => analysis.material_quality.why || analysis.material_quality.summary;
  const getFitWhy = () => analysis.fit_analysis.why || analysis.fit_analysis.summary;
  const getAuthenticityWhy = () => analysis.authenticity.why || analysis.authenticity.summary;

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

        {/* Final Recommendation - Simplified */}
        <Card className={`p-8 mb-8 ${getDecisionColor()}`}>
          <div className="flex items-start gap-4">
            {getDecisionIcon()}
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-4">{getDecisionText()}</h2>
              <div className="space-y-2">
                {analysis.final_recommendation.key_points.slice(0, 4).map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <p className="text-sm">{point}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Flash Cards Grid */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Size Analysis Flash Card */}
          <FlashCard
            icon={<Ruler className="w-6 h-6" />}
            title="Size"
            summary={getSizeText()}
            confidence={analysis.size_analysis.confidence}
            dataQuality={analysis.size_analysis.data_quality}
            why={getSizeWhy()}
            detailedEvidence={analysis.size_analysis.detailed_evidence}
            additionalContent={
              analysis.size_analysis.guidance && (
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Sizing Guidance:</p>
                  <p className="text-sm">{analysis.size_analysis.guidance}</p>
                </div>
              )
            }
          />

          {/* Material Quality Flash Card */}
          <FlashCard
            icon={<Package className="w-6 h-6" />}
            title="Material"
            summary={analysis.material_quality.summary.split('.')[0]}
            confidence={analysis.material_quality.confidence}
            dataQuality={analysis.material_quality.data_quality}
            why={getMaterialWhy()}
            detailedEvidence={analysis.material_quality.detailed_evidence}
            additionalContent={
              <div className="grid gap-3">
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Feel & Comfort:</p>
                  <p className="text-sm">{analysis.material_quality.feel}</p>
                </div>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Durability:</p>
                  <p className="text-sm">{analysis.material_quality.durability}</p>
                </div>
              </div>
            }
          />

          {/* Fit Analysis Flash Card */}
          <FlashCard
            icon={<Shirt className="w-6 h-6" />}
            title="Fit"
            summary={analysis.fit_analysis.summary.split('.')[0]}
            confidence={analysis.fit_analysis.confidence}
            dataQuality={analysis.fit_analysis.data_quality}
            why={getFitWhy()}
            detailedEvidence={analysis.fit_analysis.detailed_evidence}
            additionalContent={
              <div className="space-y-3">
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Match for Your Profile:</p>
                  <p className="text-sm">{analysis.fit_analysis.persona_match}</p>
                </div>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium text-sm mb-1">Comfort:</p>
                  <p className="text-sm">{analysis.fit_analysis.comfort}</p>
                </div>
              </div>
            }
          />

          {/* Authenticity Flash Card */}
          <FlashCard
            icon={<Shield className="w-6 h-6" />}
            title="Authenticity"
            summary={analysis.authenticity.summary.split('.')[0]}
            confidence={analysis.authenticity.confidence}
            dataQuality={analysis.authenticity.data_quality}
            why={getAuthenticityWhy()}
            detailedEvidence={analysis.authenticity.detailed_evidence}
            additionalContent={
              <>
                {analysis.authenticity.positive_signals.length > 0 && (
                  <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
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
                    <p className="text-sm text-muted-foreground">No specific quality concerns or signals found</p>
                  </div>
                )}
              </>
            }
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center">
          <Button onClick={() => navigate("/analyze")} size="lg">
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
