import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { BrandMultiSelect } from "@/components/onboarding/BrandMultiSelect";
import { styleBrandsSchema, StyleBrandsFormData } from "@/lib/schemas";
import { saveStyleBrands, getProfile } from "@/lib/profileStorage";
import { Badge } from "@/components/ui/badge";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useState } from "react";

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
  
  const profile = getProfile();
  
  const form = useForm<StyleBrandsFormData>({
    resolver: zodResolver(styleBrandsSchema),
    defaultValues: {
      brands: profile?.brands || [],
      budgetRange: profile?.budgetRange || "",
      stylePreferences: profile?.stylePreferences || []
    }
  });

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
      stylePreferences: selectedStyles
    });
    navigate("/summary");
  };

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
                  <FormLabel>Brands you usually wear *</FormLabel>
                  <FormControl>
                    <BrandMultiSelect value={field.value} onChange={field.onChange} />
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
