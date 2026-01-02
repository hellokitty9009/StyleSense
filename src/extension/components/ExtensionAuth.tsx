/// <reference types="chrome" />
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sparkles } from 'lucide-react';

const authSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type AuthFormData = z.infer<typeof authSchema>;

interface ExtensionAuthProps {
  onSuccess: () => void;
}

export const ExtensionAuth = ({ onSuccess }: ExtensionAuthProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<AuthFormData>({
    resolver: zodResolver(authSchema),
  });

  const syncSessionToExtension = async (session: any) => {
    if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
      await chrome.storage.local.set({ authSession: session });
    }
  };

  const onSubmit = async (data: AuthFormData) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const sanitizedName = data.name.toLowerCase().replace(/\s+/g, '');
      
      if (isSignUp) {
        // For signup, use simple email format (matching web app)
        const email = `${sanitizedName}@stylesense.local`;
        
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password: data.password,
          options: {
            data: { name: data.name },
          },
        });

        if (signUpError) throw signUpError;
        
        if (signUpData.session) {
          await syncSessionToExtension(signUpData.session);
          onSuccess();
        }
      } else {
        // For login, use simple email format (matching web app)
        const email = `${sanitizedName}@stylesense.local`;
        
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password: data.password,
        });

        if (signInError) throw signInError;
        
        if (signInData.session) {
          await syncSessionToExtension(signInData.session);
          onSuccess();
        }
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setError(null);
    reset();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-2 mb-6">
        <Sparkles className="h-8 w-8 text-primary" />
        <h1 className="text-xl font-bold">StyleSense</h1>
      </div>

      <p className="text-sm text-muted-foreground text-center">
        {isSignUp ? "Create an account to get started" : "Sign in to analyze products"}
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            placeholder="Enter your name"
            {...register("name")}
            disabled={isLoading}
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder={isSignUp ? "Create a password" : "Enter your password"}
            {...register("password")}
            disabled={isLoading}
          />
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          )}
        </div>

        {error && (
          <p className="text-xs text-destructive text-center">{error}</p>
        )}

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (isSignUp ? "Creating account..." : "Signing in...") : (isSignUp ? "Sign Up" : "Sign In")}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
        <button
          type="button"
          onClick={toggleMode}
          className="text-primary hover:underline"
        >
          {isSignUp ? "Sign in" : "Sign up"}
        </button>
      </p>
    </div>
  );
};
