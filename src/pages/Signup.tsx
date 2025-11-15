import { SignupForm } from "@/components/auth/SignupForm";

const Signup = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Welcome to StyleSense</h1>
          <p className="text-muted-foreground">Create your account to get started</p>
        </div>
        <SignupForm />
      </div>
    </div>
  );
};

export default Signup;
