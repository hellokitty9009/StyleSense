import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Session } from "@supabase/supabase-js";

// Check if we're in extension context
const isExtension = typeof chrome !== 'undefined' && chrome?.storage?.local;

const loginSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginForm = () => {
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Sync session to extension if available
  const syncSessionToExtension = async (session: Session) => {
    // Try to send to extension via externally_connectable
    if (typeof chrome !== 'undefined' && chrome?.runtime?.sendMessage) {
      try {
        // Get the extension ID from the URL params if present
        const urlParams = new URLSearchParams(window.location.search);
        const source = urlParams.get('source');
        
        if (source === 'sidepanel' || source === 'popup') {
          // We came from the extension, try to sync back
          console.log('[LoginForm] Attempting to sync session to extension...');
          
          // For externally_connectable, we need the extension ID
          // The extension should have stored it, or we can try to detect it
          // For now, store in localStorage so popup can retrieve it
          localStorage.setItem('pendingExtensionSession', JSON.stringify(session));
        }
      } catch (e) {
        console.log('[LoginForm] Extension sync not available:', e);
      }
    }
    
    // Also store in chrome.storage if we're in extension context
    if (isExtension) {
      try {
        await chrome.storage.local.set({ authSession: session });
        console.log('[LoginForm] Session synced to chrome.storage');
      } catch (e) {
        console.log('[LoginForm] Failed to sync to chrome.storage:', e);
      }
    }
  };

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      // Convert name to email format (same as signup)
      const email = `${data.name.toLowerCase().replace(/\s+/g, '')}@stylesense.local`;

      const { data: signInData, error } = await supabase.auth.signInWithPassword({
        email,
        password: data.password,
      });

      if (error) throw error;

      // Sync session to extension storage if available
      if (signInData.session) {
        if (isExtension) {
          await chrome.storage.local.set({ authSession: signInData.session });
        }
        // Also try to sync to extension if we came from there
        await syncSessionToExtension(signInData.session);
      }

      // Check if user has a complete profile
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', user.id)
          .single();

        // Check if profile exists and has all required fields
        const hasCompleteProfile = profile && 
          profile.gender && 
          profile.height_value && 
          profile.height_unit && 
          profile.body_type && 
          profile.preferred_fit && 
          profile.top_wear_size && 
          profile.bottom_wear_size && 
          profile.brands && 
          profile.brands.length > 0 && 
          profile.budget_range;

        toast({
          title: "Welcome back!",
          description: "You've successfully signed in.",
        });

        // Navigate based on profile completeness
        navigate(hasCompleteProfile ? "/analyze" : "/");
      } else {
        navigate("/");
      }
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error.message || "Invalid credentials. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          placeholder="Enter your name"
          {...register("name")}
          disabled={isLoading}
        />
        {errors.name && (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          placeholder="Enter your password"
          {...register("password")}
          disabled={isLoading}
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? "Logging in..." : "Log In"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Don't have an account?{" "}
        <button
          type="button"
          onClick={() => navigate("/signup")}
          className="text-primary hover:underline"
        >
          Sign up
        </button>
      </p>
    </form>
  );
};
