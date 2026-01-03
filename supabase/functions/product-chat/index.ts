import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.81.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate authentication before processing
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('No authorization header provided');
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      console.error('Authentication failed:', authError?.message);
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Authenticated user:', user.id);

    const { messages, productData, userProfile, analysisResult } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build context about the product and user
    const systemPrompt = `You are a helpful shopping assistant for StyleSense, helping users make informed purchase decisions about clothing and fashion items.

## Current Product Context
${productData ? `
- Product: ${productData.productName || 'Unknown'}
- Brand: ${productData.brand || 'Unknown'}
- Price: ₹${productData.price || 'Unknown'}
- Category: ${productData.category || 'Clothing'}
` : 'No product currently being analyzed.'}

## User Profile
${userProfile ? `
- Gender: ${userProfile.gender || 'Not specified'}
- Body Type: ${userProfile.body_type || userProfile.bodyType || 'Not specified'}
- Height: ${userProfile.height ? (typeof userProfile.height === 'object' ? `${userProfile.height.feet}'${userProfile.height.inches}"` : userProfile.height) : 'Not specified'}
- Weight: ${userProfile.weight ? `${userProfile.weight} kg` : 'Not specified'}
- Preferred Fit: ${userProfile.preferred_fit || userProfile.preferredFit || 'Not specified'}
- Top Size: ${userProfile.top_wear_size || userProfile.topWearSize || 'Not specified'}
- Bottom Size: ${userProfile.bottom_wear_size || userProfile.bottomWearSize || 'Not specified'}
- Budget Range: ${userProfile.budget_range || userProfile.budgetRange || 'Not specified'}
- Favorite Brands: ${(userProfile.brands || []).join(', ') || 'Not specified'}
- Style Preferences: ${(userProfile.style_preferences || userProfile.stylePreferences || []).join(', ') || 'Not specified'}
` : 'No user profile available.'}

## Analysis Result (if available)
${analysisResult ? `
- Recommendation: ${analysisResult.final_recommendation?.decision || 'Unknown'}
- Key Points: ${(analysisResult.final_recommendation?.key_points || []).join('; ')}
- Size: ${analysisResult.size_analysis?.runs || 'Unknown'} - ${analysisResult.size_analysis?.summary || ''}
- Material: ${analysisResult.material_quality?.assessment || 'Unknown'} - ${analysisResult.material_quality?.summary || ''}
- Fit: ${analysisResult.fit_analysis?.assessment || 'Unknown'} - ${analysisResult.fit_analysis?.summary || ''}
- Authenticity: ${analysisResult.authenticity?.assessment || 'Unknown'} - ${analysisResult.authenticity?.summary || ''}
` : 'No analysis available yet.'}

## Guidelines
- Be concise and helpful
- Consider the user's budget range when discussing value/pricing
- Reference the analysis results when relevant
- If asked about sizing, use the user's profile to give personalized advice
- If the product seems outside the user's budget range, mention it tactfully
- Be honest about any concerns from the analysis
- Keep responses short and actionable (2-4 sentences max unless asked for detail)`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required. Please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Chat error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
