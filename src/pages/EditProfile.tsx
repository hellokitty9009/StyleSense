import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { BodyTypeCard } from "@/components/onboarding/BodyTypeCard";
import { BrandMultiSelect } from "@/components/onboarding/BrandMultiSelect";
import { MaterialSelect } from "@/components/onboarding/MaterialSelect";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const MEN_TOPWEAR_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
const WOMEN_TOPWEAR_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];

const MEN_TOPWEAR_RANGES: Record<string, string> = {
  'XS': '34-36',
  'S': '36-38',
  'M': '38-40',
  'L': '40-42',
  'XL': '42-44',
  'XXL': '44-46',
  '3XL': '46-48',
  '4XL': '48-50'
};

const WOMEN_TOPWEAR_RANGES: Record<string, string> = {
  'XS': '30-32',
  'S': '32-34',
  'M': '34-36',
  'L': '36-38',
  'XL': '38-40',
  'XXL': '40-42',
  '3XL': '42-44',
  '4XL': '44-46'
};

const MEN_BOTTOMWEAR_SIZES = ['28', '30', '32', '34', '36', '38', '40', '42', '44'];
const WOMEN_BOTTOMWEAR_SIZES = ['26', '28', '30', '32', '34', '36', '38'];

const WOMEN_BOTTOMWEAR_RANGES: Record<string, string> = {
  '26': 'XS (26)',
  '28': 'S (28)',
  '30': 'M (30)',
  '32': 'L (32)',
  '34': 'XL (34)',
  '36': 'XXL (36)',
  '38': '3XL (38)'
};

const BUDGET_OPTIONS = [
  'Under ₹1,000',
  '₹1,000 - ₹3,000',
  '₹3,000 - ₹5,000',
  '₹5,000 - ₹10,000',
  'Above ₹10,000'
];

const STYLE_OPTIONS = [
  'Casual',
  'Formal',
  'Sporty',
  'Streetwear',
  'Minimalist',
  'Vintage',
  'Trendy'
];

const profileSchema = z.object({
  gender: z.enum(['male', 'female']),
  height: z.object({
    feet: z.number().min(4).max(8).optional(),
    inches: z.number().min(0).max(11).optional(),
    cm: z.number().min(1).optional(),
    unit: z.enum(['ft-in', 'cm'])
  }).refine(
    (data) => {
      if (data.unit === 'ft-in') {
        return data.feet !== undefined && data.feet >= 4 && data.feet <= 8;
      }
      return data.cm !== undefined && data.cm >= 1;
    },
    { message: "Height is required" }
  ),
  weight: z.number().min(1, "Weight is required"),
  bodyType: z.enum(['slim', 'athletic', 'average', 'curvy', 'stocky']),
  preferredFit: z.enum(['slim', 'regular', 'relaxed', 'oversized']),
  topWearSize: z.string().min(1),
  bottomWearSize: z.string().min(1),
  brands: z.array(z.string()).optional(),
  budgetRange: z.string().min(1, "Select your budget range"),
  stylePreferences: z.array(z.string()).optional(),
  materialPreferences: z.array(z.string()).optional()
});

type ProfileFormData = z.infer<typeof profileSchema>;

const EditProfile = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [heightUnit, setHeightUnit] = useState<'ft-in' | 'cm'>('ft-in');
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [userName, setUserName] = useState<string>('');

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      gender: 'male',
      height: { feet: 5, inches: 0, cm: undefined, unit: 'ft-in' },
      weight: 70,
      bodyType: 'average',
      preferredFit: 'regular',
      topWearSize: '',
      bottomWearSize: '',
      brands: [],
      budgetRange: '',
      stylePreferences: [],
      materialPreferences: []
    }
  });

  const watchGender = form.watch("gender");
  const watchBodyType = form.watch("bodyType");
  const watchPreferredFit = form.watch("preferredFit");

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

      if (profile) {
        const heightUnit = profile.height_unit as 'ft-in' | 'cm';
        let heightData;
        
        if (heightUnit === 'ft-in') {
          // Convert total inches back to feet and inches
          const totalInches = profile.height_value;
          const feet = Math.floor(totalInches / 12);
          const inches = totalInches % 12;
          heightData = { feet, inches, cm: undefined, unit: heightUnit };
        } else {
          heightData = { feet: undefined, inches: undefined, cm: profile.height_value, unit: heightUnit };
        }

        form.reset({
          gender: profile.gender as 'male' | 'female',
          height: heightData,
          weight: profile.weight || 70,
          bodyType: profile.body_type as any,
          preferredFit: profile.preferred_fit as any,
          topWearSize: profile.top_wear_size,
          bottomWearSize: profile.bottom_wear_size,
          brands: profile.brands || [],
          budgetRange: profile.budget_range,
          stylePreferences: profile.style_preferences || [],
          materialPreferences: profile.material_preferences || []
        });
        setHeightUnit(heightUnit);
        setSelectedStyles(profile.style_preferences || []);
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

  const onSubmit = async (data: ProfileFormData) => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Calculate height value based on unit
      let heightValue = 0;
      
      if (data.height.unit === 'ft-in') {
        // Convert feet and inches to total inches for storage
        const feet = data.height.feet || 0;
        const inches = data.height.inches || 0;
        heightValue = (feet * 12) + inches;
      } else {
        heightValue = data.height.cm || 0;
      }

      const { error } = await supabase
        .from('user_profiles')
        .update({
          gender: data.gender,
          height_value: heightValue,
          height_unit: data.height.unit,
          weight: data.weight,
          body_type: data.bodyType,
          preferred_fit: data.preferredFit,
          top_wear_size: data.topWearSize,
          bottom_wear_size: data.bottomWearSize,
          brands: data.brands || [],
          budget_range: data.budgetRange,
          style_preferences: selectedStyles,
          material_preferences: data.materialPreferences || [],
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id);

      if (error) throw error;

      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });

      navigate("/analyze");
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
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

  const topWearSizes = watchGender === 'male' ? MEN_TOPWEAR_SIZES : WOMEN_TOPWEAR_SIZES;
  const topWearRanges = watchGender === 'male' ? MEN_TOPWEAR_RANGES : WOMEN_TOPWEAR_RANGES;
  const bottomWearSizes = watchGender === 'male' ? MEN_BOTTOMWEAR_SIZES : WOMEN_BOTTOMWEAR_SIZES;
  const bottomWearRanges = watchGender === 'female' ? WOMEN_BOTTOMWEAR_RANGES : null;

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <Button 
            variant="default" 
            size="lg"
            onClick={() => navigate("/analyze")}
            className="font-semibold text-base"
          >
            <Sparkles className="w-5 h-5 mr-2" />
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

        <h1 className="text-4xl font-bold mb-2">Edit Your Profile</h1>
        <p className="text-muted-foreground mb-8">
          Update your body measurements, style preferences, and brands
        </p>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {/* Basics Section */}
            <Card>
              <CardHeader>
                <CardTitle>👤 Basics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <FormControl>
                        <RadioGroup
                          value={field.value}
                          onValueChange={field.onChange}
                          className="flex gap-4"
                          disabled
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="male" id="male" disabled />
                            <Label htmlFor="male" className="cursor-not-allowed opacity-50">Male</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="female" id="female" disabled />
                            <Label htmlFor="female" className="cursor-not-allowed opacity-50">Female</Label>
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
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="70"
                          {...field}
                          value={field.value || ''}
                          onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Body Type Section */}
            <Card>
              <CardHeader>
                <CardTitle>🏃 Body Type</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="bodyType"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          {(['slim', 'athletic', 'average', 'curvy', 'stocky'] as const).map((type) => (
                            <BodyTypeCard
                              key={type}
                              type={type}
                              selected={field.value === type}
                              onClick={() => field.onChange(type)}
                            />
                          ))}
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Fit & Size Section */}
            <Card>
              <CardHeader>
                <CardTitle>👕 Fit & Size</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <FormField
                  control={form.control}
                  name="preferredFit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred Fit</FormLabel>
                      <FormControl>
                        <RadioGroup
                          value={field.value}
                          onValueChange={field.onChange}
                          className="grid grid-cols-2 gap-4"
                        >
                          {(['slim', 'regular', 'relaxed', 'oversized'] as const).map((fit) => (
                            <div
                              key={fit}
                              className={`flex items-center space-x-2 border rounded-lg p-4 cursor-pointer transition-colors ${
                                field.value === fit ? 'border-primary bg-primary/5' : 'border-border'
                              }`}
                              onClick={() => field.onChange(fit)}
                            >
                              <RadioGroupItem value={fit} id={fit} />
                              <Label htmlFor={fit} className="cursor-pointer capitalize flex-1">
                                {fit}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="topWearSize"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Top Wear Size *</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select size" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-background z-50">
                          {topWearSizes.map((size) => (
                            <SelectItem key={size} value={size}>
                              {size} ({topWearRanges[size]})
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
                  name="bottomWearSize"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bottom Wear Size *</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select size" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-background z-50">
                          {bottomWearSizes.map((size) => (
                            <SelectItem key={size} value={size}>
                              {bottomWearRanges ? bottomWearRanges[size] : size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Brands Section */}
            <Card>
              <CardHeader>
                <CardTitle>🏷️ Your Favorite Brands (Optional)</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="brands"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <BrandMultiSelect
                          value={field.value || []}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Budget Section */}
            <Card>
              <CardHeader>
                <CardTitle>💰 Budget Range</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="budgetRange"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup
                          value={field.value}
                          onValueChange={field.onChange}
                          className="space-y-3"
                        >
                          {BUDGET_OPTIONS.map((option) => (
                            <div
                              key={option}
                              className={`flex items-center space-x-2 border rounded-lg p-4 cursor-pointer transition-colors ${
                                field.value === option ? 'border-primary bg-primary/5' : 'border-border'
                              }`}
                              onClick={() => field.onChange(option)}
                            >
                              <RadioGroupItem value={option} id={option} />
                              <Label htmlFor={option} className="cursor-pointer flex-1">
                                {option}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Style Preferences Section */}
            <Card>
              <CardHeader>
                <CardTitle>✨ Style Preferences (Optional)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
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
              </CardContent>
            </Card>

            {/* Material Preferences Section */}
            <Card>
              <CardHeader>
                <CardTitle>🧵 Material Preferences (Optional)</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="materialPreferences"
                  render={({ field }) => (
                    <FormItem>
                      <p className="text-sm text-muted-foreground mb-3">
                        Select the fabrics you prefer for your clothing
                      </p>
                      <FormControl>
                        <MaterialSelect
                          value={field.value || []}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/analyze")}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="flex-1" size="lg">
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
};

export default EditProfile;
