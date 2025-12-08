import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { BodyTypeCard } from "@/components/onboarding/BodyTypeCard";
import { quickProfileSchema, QuickProfileFormData } from "@/lib/schemas";
import { QuickProfileData } from "@/types/profile";
import { saveQuickProfile, getProfile } from "@/lib/profileStorage";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const MEN_TOPWEAR_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
const MEN_TOPWEAR_RANGES: Record<string, string> = {
  "XS": "34-36",
  "S": "36-38",
  "M": "38-40",
  "L": "40-42",
  "XL": "42-44",
  "XXL": "44-46",
  "3XL": "46-48",
  "4XL": "48-50"
};

const WOMEN_TOPWEAR_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const WOMEN_TOPWEAR_RANGES: Record<string, string> = {
  "XS": "32-34",
  "S": "34-36",
  "M": "36-38",
  "L": "38-40",
  "XL": "40-42",
  "XXL": "42-44",
  "3XL": "44-46"
};

const MEN_BOTTOMWEAR_SIZES = Array.from({length: 17}, (_, i) => (28 + i).toString());
const WOMEN_BOTTOMWEAR_SIZES = Array.from({length: 15}, (_, i) => (24 + i).toString());

const Index = () => {
  const navigate = useNavigate();
  const profile = getProfile();
  const [heightUnit, setHeightUnit] = useState<'ft-in' | 'cm'>('ft-in');
  const [loading, setLoading] = useState(true);
  
  const form = useForm<QuickProfileFormData>({
    resolver: zodResolver(quickProfileSchema),
    defaultValues: {
      gender: (profile?.gender as 'male' | 'female') || 'male',
      height: {
        feet: profile?.height?.feet || 5,
        inches: profile?.height?.inches || 0,
        cm: profile?.height?.cm || undefined,
        unit: (profile?.height?.unit as 'ft-in' | 'cm') || 'ft-in'
      },
      weight: profile?.weight || 70,
      bodyType: (profile?.bodyType as 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky') || 'average',
      preferredFit: (profile?.preferredFit as 'slim' | 'regular' | 'relaxed' | 'oversized') || 'regular',
      topWearSize: profile?.topWearSize || "",
      bottomWearSize: profile?.bottomWearSize || ""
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
          const heightUnit = userProfile.height_unit as 'ft-in' | 'cm';
          let heightData: {
            feet?: number;
            inches?: number;
            cm?: number;
            unit: 'ft-in' | 'cm';
          };
          
          if (heightUnit === 'ft-in') {
            // Convert total inches back to feet and inches
            const totalInches = userProfile.height_value;
            const feet = Math.floor(totalInches / 12);
            const inches = totalInches % 12;
            heightData = { feet, inches, cm: undefined, unit: 'ft-in' };
          } else {
            heightData = { feet: undefined, inches: undefined, cm: userProfile.height_value, unit: 'cm' };
          }

          form.reset({
            gender: userProfile.gender as 'male' | 'female',
            height: heightData,
            weight: userProfile.weight || 70,
            bodyType: userProfile.body_type as any,
            preferredFit: userProfile.preferred_fit as any,
            topWearSize: userProfile.top_wear_size || "",
            bottomWearSize: userProfile.bottom_wear_size || ""
          });
          setHeightUnit(heightUnit);
        }
      }
      setLoading(false);
    };
    fetchProfile();
  }, [form, navigate]);

  const watchGender = form.watch("gender");
  const watchBodyType = form.watch("bodyType");
  const watchPreferredFit = form.watch("preferredFit");

  const onSubmit = (data: QuickProfileFormData) => {
    const profileData: QuickProfileData = {
      gender: data.gender,
      height: {
        ...data.height,
        unit: data.height.unit
      } as QuickProfileData['height'],
      weight: data.weight,
      bodyType: data.bodyType,
      preferredFit: data.preferredFit,
      topWearSize: data.topWearSize,
      bottomWearSize: data.bottomWearSize
    };
    saveQuickProfile(profileData);
    navigate("/style-brands");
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
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <div className="flex-1" />
          <ProfileMenu />
        </div>
        <ProgressIndicator currentStep={1} totalSteps={4} color="bg-blue-500" />
        
        <h1 className="text-4xl font-bold mb-2">Let's Find Your Perfect Fit</h1>
        <p className="text-muted-foreground mb-8">
          This helps us recommend the right size across different brands.
        </p>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {/* Section A: Basics */}
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Basics</h2>
              
              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender *</FormLabel>
                    <FormControl>
                      <RadioGroup onValueChange={field.onChange} value={field.value} className="flex gap-4">
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="male" id="male" />
                          <label htmlFor="male" className="cursor-pointer">Male</label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="female" id="female" />
                          <label htmlFor="female" className="cursor-pointer">Female</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <FormLabel>Height *</FormLabel>
                <div className="flex gap-2 items-start">
                  {heightUnit === 'ft-in' ? (
                    <>
                      <FormField
                        control={form.control}
                        name="height.feet"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select 
                              value={field.value?.toString()} 
                              onValueChange={(value) => field.onChange(parseInt(value))}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Feet" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="bg-background z-50">
                                {[4, 5, 6, 7, 8].map((ft) => (
                                  <SelectItem key={ft} value={ft.toString()}>
                                    {ft} ft
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="height.inches"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select 
                              value={field.value?.toString()} 
                              onValueChange={(value) => field.onChange(parseInt(value))}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Inches" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="bg-background z-50">
                                {Array.from({ length: 12 }, (_, i) => i).map((inch) => (
                                  <SelectItem key={inch} value={inch.toString()}>
                                    {inch} in
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </>
                  ) : (
                    <FormField
                      control={form.control}
                      name="height.cm"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input 
                              type="number" 
                              placeholder="175"
                              {...field}
                              value={field.value || ''}
                              onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  <Select 
                    value={heightUnit} 
                    onValueChange={(value: 'ft-in' | 'cm') => {
                      setHeightUnit(value);
                      form.setValue('height.unit', value);
                    }}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-background z-50">
                      <SelectItem value="ft-in">Feet/Inches</SelectItem>
                      <SelectItem value="cm">CM</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <FormField
                control={form.control}
                name="weight"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Weight (kg) *</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input 
                          type="number" 
                          placeholder="75"
                          {...field}
                          value={field.value || ''}
                          onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                        />
                      </FormControl>
                      <div className="flex items-center px-3 py-2 border rounded-md bg-muted text-muted-foreground text-sm w-16 justify-center">
                        kg
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Section B: Body Type */}
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Body Type *</h2>
              <FormField
                control={form.control}
                name="bodyType"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        {(['slim', 'athletic', 'average', 'curvy', 'stocky'] as const).map((type) => (
                          <BodyTypeCard
                            key={type}
                            type={type}
                            selected={watchBodyType === type}
                            onClick={() => field.onChange(type)}
                          />
                        ))}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Section C: Fit & Size */}
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Fit & Size</h2>
              
              <FormField
                control={form.control}
                name="preferredFit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Preferred Fit *</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {(['slim', 'regular', 'relaxed', 'oversized'] as const).map((fit) => (
                          <Button
                            key={fit}
                            type="button"
                            variant={watchPreferredFit === fit ? "default" : "outline"}
                            onClick={() => field.onChange(fit)}
                            className="capitalize"
                          >
                            {fit}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="topWearSize"
                render={({ field }) => {
                  const sizes = watchGender === 'male' ? MEN_TOPWEAR_SIZES : WOMEN_TOPWEAR_SIZES;
                  const ranges = watchGender === 'male' ? MEN_TOPWEAR_RANGES : WOMEN_TOPWEAR_RANGES;
                  
                  return (
                    <FormItem>
                      <FormLabel>Top Wear Size *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select size" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-background z-50">
                          {sizes.map((size) => (
                            <SelectItem key={size} value={size}>
                              {size} ({ranges[size]})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <FormField
                control={form.control}
                name="bottomWearSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bottom Wear Size (Waist) *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select waist size" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-background z-50">
                        {(watchGender === 'male' ? MEN_BOTTOMWEAR_SIZES : WOMEN_BOTTOMWEAR_SIZES).map((size) => (
                          <SelectItem key={size} value={size}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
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

export default Index;
