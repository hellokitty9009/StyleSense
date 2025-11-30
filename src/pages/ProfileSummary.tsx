import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { getProfile, clearProfile } from "@/lib/profileStorage";
import { useToast } from "@/hooks/use-toast";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const ProfileSummary = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const profile = getProfile();

  useEffect(() => {
    const checkProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: userProfile } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        // Check if profile is complete in database
        const hasCompleteProfile = userProfile && 
          userProfile.gender && 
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
      }
      setLoading(false);
    };
    checkProfile();
  }, [navigate]);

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

  if (!profile) {
    navigate("/");
    return null;
  }

  const handleStartStyling = async () => {
    setSaving(true);
    
    try {
      // Get the current user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Error",
          description: "You must be logged in to continue.",
          variant: "destructive"
        });
        navigate("/login");
        return;
      }

      // Calculate height value based on unit
      let heightValue = 0;
      let heightUnit = profile.height?.unit || 'ft-in';
      
      if (heightUnit === 'ft-in') {
        // Convert feet and inches to total inches for storage
        const feet = profile.height?.feet || 5;
        const inches = profile.height?.inches || 0;
        heightValue = (feet * 12) + inches;
      } else {
        heightValue = profile.height?.cm || 170;
      }

      // Get user name from auth metadata
      const userName = user.user_metadata?.name || '';

      // Ensure required fields have values
      const profileData = {
        user_id: user.id,
        name: userName,
        gender: profile.gender || 'men',
        height_value: heightValue,
        height_unit: heightUnit,
        weight: profile.weight || 70,
        body_type: profile.bodyType || 'average',
        preferred_fit: profile.preferredFit || 'regular',
        top_wear_size: profile.topWearSize || '',
        bottom_wear_size: profile.bottomWearSize || '',
        brands: profile.brands || [],
        budget_range: profile.budgetRange || '',
        style_preferences: profile.stylePreferences || [],
        material_preferences: profile.materialPreferences || []
      };

      // Save or update profile in database
      const { error } = await supabase
        .from('user_profiles')
        .upsert(profileData, {
          onConflict: 'user_id'
        });

      if (error) {
        console.error('Error saving profile:', error);
        throw error;
      }

      // Clear localStorage after successful save
      clearProfile();

      toast({
        title: "Success",
        description: "Your profile has been saved!",
      });

      navigate("/analyze");
      } catch (error) {
        console.error('Error saving profile:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to save profile. Please try again.';
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive"
        });
      } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/style-brands")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <ProfileMenu />
        </div>

        <ProgressIndicator currentStep={3} totalSteps={4} color="bg-green-500" />

        <h1 className="text-4xl font-bold mb-2">Your Fit Profile</h1>
        <p className="text-muted-foreground mb-8">
          Review your details before we start analyzing products
        </p>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>👤 Your Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="font-semibold mb-3 text-sm text-muted-foreground">Body Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gender:</span>
                  <span className="font-medium capitalize">{profile.gender}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Height:</span>
                  <span className="font-medium">
                    {profile.height?.unit === 'ft-in' 
                      ? `${profile.height?.feet}'${profile.height?.inches}"` 
                      : `${profile.height?.cm} cm`}
                  </span>
                </div>
                {profile.weight && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Weight:</span>
                    <span className="font-medium">{profile.weight} kg</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Body type:</span>
                  <span className="font-medium capitalize">{profile.bodyType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Preferred fit:</span>
                  <span className="font-medium capitalize">{profile.preferredFit}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Top wear size:</span>
                  <span className="font-medium">{profile.topWearSize}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bottom wear size:</span>
                  <span className="font-medium">{profile.bottomWearSize}</span>
                </div>
              </div>
            </div>

            <div className="border-t pt-6">
              <h3 className="font-semibold mb-3 text-sm text-muted-foreground">Style & Brands</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Brands:</span>
                  <span className="font-medium text-right">{profile.brands?.join(", ") || "None selected"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Budget:</span>
                  <span className="font-medium">{profile.budgetRange}</span>
                </div>
                {profile.stylePreferences && profile.stylePreferences.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Style:</span>
                    <span className="font-medium text-right">
                      {profile.stylePreferences.join(", ")}
                    </span>
                  </div>
                )}
                {profile.materialPreferences && profile.materialPreferences.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Materials:</span>
                    <span className="font-medium text-right">
                      {profile.materialPreferences.join(", ")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button
            variant="outline"
            onClick={() => navigate("/")}
            className="flex-1"
          >
            Edit Details
          </Button>
          <Button
            onClick={handleStartStyling}
            disabled={saving}
            className="flex-1"
            size="lg"
          >
            {saving ? "Saving..." : "Start Styling — Paste a Product Link →"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProfileSummary;
