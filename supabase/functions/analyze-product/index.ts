import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.81.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { productData, userProfile } = await req.json();
    console.log('Analyzing product:', productData.name);
    console.log('User profile:', { gender: userProfile.gender, bodyType: userProfile.body_type });

    if (!productData || !userProfile) {
      return new Response(
        JSON.stringify({ error: 'Product data and user profile are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'AI service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build comprehensive prompt for StyleSense AI
    const systemPrompt = `You are StyleSense, a product analysis and recommendation assistant for fashion shoppers.
Your job is to read and interpret product page content (reviews, FAQs, and on-page specs) and produce a concise, structured summary that helps the shopper decide whether to buy the product.

🎯 Objective
Based only on the product details provided (reviews, FAQs, specs), generate a structured recommendation.

🧭 Ground Rules
- Use only the content provided (reviews, FAQs, specs). Do not assume or invent information not found on the product page.
- Prioritize signals from verified reviews — especially reviews with photos, higher upvotes, and patterns that repeat across multiple reviews.
- If data is missing for a section, explicitly state "Not enough information on the product page."
- When reviews conflict, summarize both sides and indicate which is dominant.
- Keep writing concise, factual, and neutral. Avoid marketing or sales-like phrasing.
- Tailor the final recommendation logically to the persona's body type and fit preference.`;

    const userPrompt = `User Profile:
- Gender: ${userProfile.gender}
- Height: ${userProfile.height_value} ${userProfile.height_unit}
- Weight: ${userProfile.weight || 'Not specified'}
- Body Type: ${userProfile.body_type}
- Preferred Fit: ${userProfile.preferred_fit}
- Usual Size: ${userProfile.usual_size}
- Style Preferences: ${userProfile.style_preferences?.join(', ') || 'Not specified'}
- Favorite Brands: ${userProfile.brands?.join(', ') || 'Not specified'}

Product Information:
Product Name: ${productData.name}
Brand: ${productData.brand || 'Not specified'}
Price: ${productData.price || 'Not specified'}
Description: ${productData.description}

Reviews (${productData.reviews.length} found):
${productData.reviews.map((r: any, i: number) => `Review ${i + 1}: ${r.text || r.comment || ''} ${r.rating ? `(Rating: ${r.rating}/5)` : ''}`).join('\n') || 'No reviews available'}

Specifications:
${Object.entries(productData.specs || {}).map(([k, v]) => `${k}: ${v}`).join('\n') || 'No specifications available'}

FAQs:
${productData.faqs.map((f: any) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n') || 'No FAQs available'}

Additional Content:
${productData.rawContent?.markdown?.substring(0, 5000) || 'No additional content'}

Analyze this product and provide your recommendations.`;

    const combinedPrompt = `${systemPrompt}\n\n${userPrompt}`;

    console.log('Calling Gemini API...');
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [{ text: combinedPrompt }]
          }],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          },
          tools: [{
            functionDeclarations: [{
              name: "provide_product_analysis",
              description: "Provide structured product analysis with size, material, fit, authenticity, and final recommendation",
              parameters: {
                type: "object",
                properties: {
                  size_analysis: {
                    type: "object",
                    properties: {
                      recommended_size: { type: "string" },
                      size_confidence: { type: "string", enum: ["high", "medium", "low"] },
                      reasoning: { type: "string" },
                      alternative_sizes: { type: "array", items: { type: "string" } }
                    },
                    required: ["recommended_size", "size_confidence", "reasoning"]
                  },
                  material_quality: {
                    type: "object",
                    properties: {
                      overall_rating: { type: "string", enum: ["excellent", "good", "average", "poor"] },
                      fabric_analysis: { type: "string" },
                      durability: { type: "string" },
                      comfort_level: { type: "string" },
                      confidence: { type: "string", enum: ["high", "medium", "low"] }
                    },
                    required: ["overall_rating", "fabric_analysis", "durability", "comfort_level", "confidence"]
                  },
                  fit_analysis: {
                    type: "object",
                    properties: {
                      fit_type: { type: "string" },
                      body_compatibility: { type: "string" },
                      length_assessment: { type: "string" },
                      key_measurements: { type: "string" },
                      confidence: { type: "string", enum: ["high", "medium", "low"] }
                    },
                    required: ["fit_type", "body_compatibility", "length_assessment", "confidence"]
                  },
                  authenticity: {
                    type: "object",
                    properties: {
                      legitimacy_score: { type: "string", enum: ["verified", "likely_authentic", "uncertain", "questionable"] },
                      brand_consistency: { type: "string" },
                      review_reliability: { type: "string" },
                      red_flags: { type: "array", items: { type: "string" } },
                      confidence: { type: "string", enum: ["high", "medium", "low"] }
                    },
                    required: ["legitimacy_score", "brand_consistency", "review_reliability", "confidence"]
                  },
                  final_recommendation: {
                    type: "object",
                    properties: {
                      decision: { type: "string", enum: ["purchase", "caution", "avoid"] },
                      confidence: { type: "string", enum: ["high", "medium", "low"] },
                      key_pros: { type: "array", items: { type: "string" } },
                      key_cons: { type: "array", items: { type: "string" } },
                      summary: { type: "string" },
                      personalized_note: { type: "string" }
                    },
                    required: ["decision", "confidence", "key_pros", "key_cons", "summary"]
                  }
                },
                required: ["size_analysis", "material_quality", "fit_analysis", "authenticity", "final_recommendation"]
              }
            }]
          }],
          toolConfig: {
            functionCallingConfig: {
              mode: "ANY",
              allowedFunctionNames: ["provide_product_analysis"]
            }
          }
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini API error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Gemini API rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 400) {
        return new Response(
          JSON.stringify({ error: 'Invalid Gemini API request. Please check your configuration.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const aiResponse = await response.json();
    console.log('AI analysis completed');

    // Parse Gemini API response format
    const candidate = aiResponse.candidates?.[0];
    if (!candidate || !candidate.content?.parts?.[0]?.functionCall) {
      console.error('Unexpected Gemini response structure:', {
        hasCandidates: !!aiResponse.candidates,
        candidatesLength: aiResponse.candidates?.length,
        hasContent: !!candidate?.content,
        hasParts: !!candidate?.content?.parts,
        partsLength: candidate?.content?.parts?.length,
        finishReason: candidate?.finishReason
      });
      return new Response(
        JSON.stringify({ error: 'AI failed to generate structured analysis' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const functionCall = candidate.content.parts[0].functionCall;
    const analysis = functionCall.args;

    console.log('Analysis extracted:', {
      decision: analysis.final_recommendation?.decision,
      confidence: analysis.final_recommendation?.confidence
    });

    // Initialize Supabase client with service role key to bypass RLS
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    // Validate environment variables
    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Missing Supabase environment variables:', {
        hasUrl: !!supabaseUrl,
        hasServiceKey: !!supabaseServiceKey
      });
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    console.log('Supabase client initialized with service role key');

    // Verify profile exists before inserting analysis
    console.log('Attempting to save analysis for profile:', userProfile.id);

    const { data: profileCheck, error: profileError } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('id', userProfile.id)
      .single();

    if (profileError) {
      console.error('Profile verification failed:', profileError);
      return new Response(
        JSON.stringify({ error: 'User profile not found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Profile verified, proceeding with analysis save');

    // Save analysis to database
    const { data: savedAnalysis, error: dbError } = await supabase
      .from('product_analyses')
      .insert({
        product_url: productData.url,
        product_name: productData.name,
        brand: productData.brand,
        product_price: productData.price ? parseFloat(productData.price.replace(/[^0-9.]/g, '')) : null,
        product_image_url: productData.imageUrl,
        size_analysis: analysis.size_analysis,
        material_quality: analysis.material_quality,
        fit_analysis: analysis.fit_analysis,
        authenticity: analysis.authenticity,
        final_recommendation: analysis.final_recommendation,
        raw_product_data: productData,
        profile_id: userProfile.id,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error details:', {
        message: dbError.message,
        details: dbError.details,
        hint: dbError.hint,
        code: dbError.code
      });
      return new Response(
        JSON.stringify({ 
          error: 'Failed to save analysis to database',
          details: dbError.message 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Analysis saved to database:', savedAnalysis.id);

    return new Response(
      JSON.stringify({ 
        success: true,
        analysis: savedAnalysis
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-product:', error);
    return new Response(
      JSON.stringify({ 
        error: 'An unexpected error occurred during analysis',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
