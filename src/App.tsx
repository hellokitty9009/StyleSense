import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import StyleBrands from "./pages/StyleBrands";
import ProfileSummary from "./pages/ProfileSummary";
import ProductAnalysis from "./pages/ProductAnalysis";
import AnalysisResult from "./pages/AnalysisResult";
import EditProfile from "./pages/EditProfile";
import ExtensionBuild from "./pages/ExtensionBuild";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
          <Route path="/style-brands" element={<ProtectedRoute><StyleBrands /></ProtectedRoute>} />
          <Route path="/summary" element={<ProtectedRoute><ProfileSummary /></ProtectedRoute>} />
          <Route path="/analyze" element={<ProtectedRoute><ProductAnalysis /></ProtectedRoute>} />
          <Route path="/analysis-result/:id" element={<ProtectedRoute><AnalysisResult /></ProtectedRoute>} />
          <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
          <Route path="/extension-build" element={<ExtensionBuild />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
