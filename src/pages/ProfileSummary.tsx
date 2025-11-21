import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressIndicator } from "@/components/onboarding/ProgressIndicator";
import { getProfile, clearProfile } from "@/lib/profileStorage";
import { useToast } from "@/hooks/use-toast";
import { ProfileMenu } from "@/components/auth/ProfileMenu";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const ProfileSummary = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const profile = getProfile();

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

      // Save or update profile in database
      const { error } = await supabase
        .from('user_profiles')
        .upsert({
          user_id: user.id,
          gender: profile.gender,
          height_value: profile.height?.value || 0,
          height_unit: profile.height?.unit || 'ft',
          weight: profile.weight,
          body_type: profile.bodyType,
          preferred_fit: profile.preferredFit,
          top_wear_size: profile.topWearSize || '',
          bottom_wear_size: profile.bottomWearSize || '',
          brands: profile.brands || [],
          budget_range: profile.budgetRange || '',
          style_preferences: profile.stylePreferences || []
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      // Clear localStorage after successful save
      clearProfile();

      toast({
        title: "Success",
        description: "Your profile has been saved!",
      });

      navigate("/analyze");
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({
        title: "Error",
        description: "Failed to save profile. Please try again.",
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
                    {profile.height?.value} {profile.height?.unit}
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
                  <span className="font-medium text-right">{profile.brands?.join(", ")}</span>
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
