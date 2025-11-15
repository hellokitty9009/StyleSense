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

const MEN_SIZES = ["30", "32", "34", "36", "38", "40", "42"];
const WOMEN_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const Index = () => {
  const navigate = useNavigate();
  const profile = getProfile();
  const [heightUnit, setHeightUnit] = useState<'ft' | 'cm'>('ft');
  const [loading, setLoading] = useState(true);
  
  const form = useForm<QuickProfileFormData>({
    resolver: zodResolver(quickProfileSchema),
    defaultValues: {
      gender: (profile?.gender as 'men' | 'women' | 'unisex') || 'men',
      height: {
        value: profile?.height?.value || 0,
        unit: (profile?.height?.unit as 'ft' | 'cm') || 'ft'
      },
      weight: profile?.weight,
      bodyType: (profile?.bodyType as 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky') || 'average',
      preferredFit: (profile?.preferredFit as 'slim' | 'regular' | 'relaxed' | 'oversized') || 'regular',
      usualSize: profile?.usualSize || ""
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
          form.reset({
            gender: userProfile.gender as 'men' | 'women' | 'unisex',
            height: {
              value: userProfile.height_value,
              unit: userProfile.height_unit as 'ft' | 'cm'
            },
            weight: userProfile.weight || undefined,
            bodyType: userProfile.body_type as any,
            preferredFit: userProfile.preferred_fit as any,
            usualSize: userProfile.usual_size
          });
          setHeightUnit(userProfile.height_unit as 'ft' | 'cm');
        }
      }
      setLoading(false);
    };
    fetchProfile();
  }, [form]);

  const watchGender = form.watch("gender");
  const watchBodyType = form.watch("bodyType");
  const watchPreferredFit = form.watch("preferredFit");

  const onSubmit = (data: QuickProfileFormData) => {
    const profileData: QuickProfileData = {
      gender: data.gender,
      height: {
        value: data.height.value,
        unit: data.height.unit
      },
      weight: data.weight,
      bodyType: data.bodyType,
      preferredFit: data.preferredFit,
      usualSize: data.usualSize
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
                          <RadioGroupItem value="men" id="men" />
                          <label htmlFor="men" className="cursor-pointer">Men</label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="women" id="women" />
                          <label htmlFor="women" className="cursor-pointer">Women</label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="unisex" id="unisex" />
                          <label htmlFor="unisex" className="cursor-pointer">Unisex</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="height.value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Height *</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input 
                          type="number" 
                          placeholder={heightUnit === 'ft' ? "5.10" : "175"}
                          {...field}
                          onChange={e => field.onChange(parseFloat(e.target.value))}
                        />
                      </FormControl>
                      <Select 
                        value={heightUnit} 
                        onValueChange={(value: 'ft' | 'cm') => {
                          setHeightUnit(value);
                          form.setValue('height.unit', value);
                        }}
                      >
                        <SelectTrigger className="w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ft">ft</SelectItem>
                          <SelectItem value="cm">cm</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="weight"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Weight (optional)</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input 
                          type="number" 
                          placeholder="75"
                          {...field}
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
                name="usualSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Usual Size *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select your size" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(watchGender === 'men' ? MEN_SIZES : WOMEN_SIZES).map((size) => (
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
