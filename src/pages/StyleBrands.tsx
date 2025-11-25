import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { BrandMultiSelect } from "@/components/onboarding/BrandMultiSelect";
import { MaterialSelect } from "@/components/onboarding/MaterialSelect";
import { styleBrandsSchema, StyleBrandsFormData } from "@/lib/schemas";
import { saveStyleBrands, getProfile } from "@/lib/profileStorage";
import { Badge } from "@/components/ui/badge";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const BUDGET_OPTIONS = [
  "Under ₹1,000",
  "₹1,000 – ₹2,500",
  "₹2,500 – ₹5,000",
  "₹5,000 – ₹10,000",
  "₹10,000+"
];

const STYLE_OPTIONS = ["Minimal", "Streetwear", "Casual", "Workwear", "Formal", "Sporty"];

const StyleBrands = () => {
  const navigate = useNavigate();
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  
  const profile = getProfile();
  
  const form = useForm<StyleBrandsFormData>({
    resolver: zodResolver(styleBrandsSchema),
    defaultValues: {
      brands: profile?.brands || [],
      budgetRange: profile?.budgetRange || "",
      stylePreferences: profile?.stylePreferences || [],
      materialPreferences: profile?.materialPreferences || []
    }
  });

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: userProfile } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (userProfile) {
          // Check if profile is complete
          const hasCompleteProfile = userProfile.gender && 
            userProfile.height_value && 
            userProfile.height_unit && 
            userProfile.weight &&
            userProfile.body_type && 
            userProfile.preferred_fit && 
            userProfile.top_wear_size && 
            userProfile.bottom_wear_size && 
            userProfile.budget_range;

          // If profile is complete, redirect to analyze page
          if (hasCompleteProfile) {
            navigate("/analyze");
            return;
          }

          // Otherwise, pre-fill the form for editing
          form.reset({
            brands: userProfile.brands,
            budgetRange: userProfile.budget_range,
            stylePreferences: userProfile.style_preferences || [],
            materialPreferences: userProfile.material_preferences || []
          });
          setSelectedStyles(userProfile.style_preferences || []);
        }
      }
      setLoading(false);
    };
    fetchProfile();
  }, [form, navigate]);

  const toggleStyle = (style: string) => {
    const newStyles = selectedStyles.includes(style)
      ? selectedStyles.filter(s => s !== style)
      : [...selectedStyles, style];
    setSelectedStyles(newStyles);
    form.setValue('stylePreferences', newStyles);
  };

  const onSubmit = (data: StyleBrandsFormData) => {
    saveStyleBrands({
      brands: data.brands,
      budgetRange: data.budgetRange,
      stylePreferences: selectedStyles,
      materialPreferences: data.materialPreferences
    });
    navigate("/summary");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <ProfileMenu />
        </div>

        <ProgressIndicator currentStep={2} totalSteps={4} color="bg-purple-500" />

        <h1 className="text-4xl font-bold mb-2">Tell Us About Your Style</h1>
        <p className="text-muted-foreground mb-8">
          This helps us understand sizing across brands you know
        </p>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <FormField
              control={form.control}
              name="brands"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Brands you usually wear (optional)</FormLabel>
                  <FormControl>
                    <BrandMultiSelect value={field.value || []} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="budgetRange"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your typical budget per item (₹) *</FormLabel>
                  <FormControl>
                    <RadioGroup onValueChange={field.onChange} value={field.value}>
                      {BUDGET_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <RadioGroupItem value={option} id={option} />
                          <label htmlFor={option} className="text-sm cursor-pointer">
                            {option}
                          </label>
                        </div>
                      ))}
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <FormLabel>Your style vibe (optional)</FormLabel>
              <div className="flex flex-wrap gap-2 mt-2">
                {STYLE_OPTIONS.map((style) => (
                  <Badge
                    key={style}
                    variant={selectedStyles.includes(style) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => toggleStyle(style)}
                  >
                    {style}
                  </Badge>
                ))}
              </div>
            </div>

            <FormField
              control={form.control}
              name="materialPreferences"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Preferred Clothing Materials (optional)</FormLabel>
                  <p className="text-sm text-muted-foreground mb-3">
                    Select the fabrics you prefer for your clothing
                  </p>
                  <FormControl>
                    <MaterialSelect value={field.value || []} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" size="lg" className="w-full">
              Next →
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
};

export default StyleBrands;
