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
    // Validate authentication BEFORE any expensive operations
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

    const { productData, userProfile } = await req.json();
    console.log('Analyzing product:', productData.name);
    console.log('User profile:', { gender: userProfile.gender, bodyType: userProfile.body_type });

    if (!productData || !userProfile) {
      return new Response(
        JSON.stringify({ error: 'Product data and user profile are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured');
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
- Tailor the final recommendation logically to the persona's body type and fit preference.

📏 CRITICAL: SIZE vs FIT Evidence Separation

⚠️ SIZE ANALYSIS - Include evidence that contains ANY of these:
- Size labels: S, M, L, XL, XXL, or numeric sizes (32, 34, 42, 44, etc.)
- The word "size" or "sizing"
- "Runs small", "runs large", "true to size"
- "Size up", "size down", "order bigger/smaller"
- Size chart references

✅ CORRECT SIZE evidence examples:
- "Size M fit perfectly" ✓ (contains "Size M")
- "I ordered size 44 and it was too small" ✓ (contains size number)
- "Runs true to size" ✓ (sizing feedback)
- "Had to size up from my usual" ✓ (sizing recommendation)

❌ WRONG - These should NOT be in SIZE (no size reference):
- "The fit was spot-on" ✗ (no size mentioned, fit-only)
- "Comfortable and flattering" ✗ (no size mentioned)
- "Fits well on my body type" ✗ (no size mentioned, fit-only)
- "Perfect drape and silhouette" ✗ (no size mentioned)

⚠️ FIT ANALYSIS - Include evidence about how garment fits/feels:
- Drape, silhouette, comfort
- Body type compatibility
- How it looks when worn
- Length and coverage feedback

🔐 CRITICAL: AUTHENTICITY Definition
AUTHENTICITY - Include ONLY evidence about:
- Product received matches the listing photos/description
- Brand genuineness concerns (fake/counterfeit mentions)
- Packaging, tags, and labels authenticity
- "Exactly as shown" or "not as expected/different from photos" comments
- Seller reliability signals
DO NOT include material quality, fabric feel, or durability in authenticity - those belong in Material Quality.

📊 DATA QUALITY Classification - STRICT RULES
For each section, assess data quality:
- "solid": 5+ CONSISTENT review mentions with AGREEMENT (no significant contradictions)
- "sparse": Use this if ANY of these are true:
  * Fewer than 5 mentions
  * Reviews contradict each other (e.g., some say "runs small" while others say "runs large")
  * Conflicting opinions on the same aspect
  * Data is mostly inferred rather than explicitly stated
  * Mixed signals that don't show clear consensus

When in doubt, default to "sparse". Only use "solid" when there is clear, consistent agreement.`;

    const userPrompt = `User Profile:
- Gender: ${userProfile.gender}
- Height: ${userProfile.height_value} ${userProfile.height_unit}
- Weight: ${userProfile.weight || 'Not specified'}
- Body Type: ${userProfile.body_type}
- Preferred Fit: ${userProfile.preferred_fit}
- Top Wear Size: ${userProfile.top_wear_size}
- Bottom Wear Size: ${userProfile.bottom_wear_size}
- Style Preferences: ${userProfile.style_preferences?.join(', ') || 'Not specified'}
- Favorite Brands: ${userProfile.brands?.join(', ') || 'Not specified'}

Product Information:
Product Name: ${productData.name}
Brand: ${productData.brand || 'Not specified'}
Price: ${productData.price || 'Not specified'}
Description: ${productData.description}

Reviews (${productData.reviews.length} found):
${productData.reviews.map((r: any, i: number) => `Review ${i + 1}: ${r.text}`).join('\n') || 'No reviews available'}

Specifications:
${Object.entries(productData.specs || {}).map(([k, v]) => `${k}: ${v}`).join('\n') || 'No specifications available'}

FAQs:
${productData.faqs.map((f: any) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n') || 'No FAQs available'}

Additional Content:
${productData.rawContent?.markdown?.substring(0, 5000) || 'No additional content'}

Analyze this product and provide your recommendations.`;

    console.log('Calling Lovable AI...');
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'provide_product_analysis',
            description: 'Provide structured product analysis with size, material quality, fit, authenticity, and final recommendation',
            parameters: {
              type: 'object',
              properties: {
                size_analysis: {
                  type: 'object',
                  properties: {
                    summary: { type: 'string', description: 'Summary of sizing feedback from reviews' },
                    runs: { type: 'string', enum: ['true_to_size', 'small', 'large'], description: 'Whether product runs true to size, small, or large' },
                    why: { type: 'string', description: 'Brief explanation of why this sizing conclusion was reached' },
                    data_quality: { type: 'string', enum: ['solid', 'sparse'], description: 'solid = 5+ consistent reviews WITH AGREEMENT. sparse = fewer reviews, conflicting opinions, or contradictory data' },
                    confidence: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Confidence level based on available data' },
                    detailed_evidence: { type: 'array', items: { type: 'string' }, description: 'MUST contain a size reference (S/M/L/XL, numbers like 32/44, "size", "sizing", "runs small/large"). Example: "Size M fit perfectly" is valid. "The fit was spot-on" is NOT valid (no size reference).' }
                  },
                  required: ['summary', 'runs', 'why', 'data_quality', 'confidence', 'detailed_evidence']
                },
                material_quality: {
                  type: 'object',
                  properties: {
                    summary: { type: 'string', description: 'Overall material quality assessment' },
                    durability: { type: 'string', description: 'Durability and wash feedback' },
                    feel: { type: 'string', description: 'Feel, comfort, and breathability' },
                    why: { type: 'string', description: 'Brief explanation of the material quality assessment' },
                    data_quality: { type: 'string', enum: ['solid', 'sparse'], description: 'solid = 5+ consistent reviews WITH AGREEMENT. sparse = fewer reviews, conflicting opinions, or contradictory data' },
                    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
                    detailed_evidence: { type: 'array', items: { type: 'string' }, description: 'Evidence about material quality, fabric feel, durability, washing experience from reviews' }
                  },
                  required: ['summary', 'durability', 'feel', 'why', 'data_quality', 'confidence', 'detailed_evidence']
                },
                fit_analysis: {
                  type: 'object',
                  properties: {
                    summary: { type: 'string', description: 'How the garment fits and drapes' },
                    persona_match: { type: 'string', description: 'How well it matches user\'s preferred fit and body type' },
                    comfort: { type: 'string', description: 'Comfort and movement feedback' },
                    why: { type: 'string', description: 'Brief explanation of the fit analysis' },
                    data_quality: { type: 'string', enum: ['solid', 'sparse'], description: 'solid = 5+ consistent reviews WITH AGREEMENT. sparse = fewer reviews, conflicting opinions, or contradictory data' },
                    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
                    detailed_evidence: { type: 'array', items: { type: 'string' }, description: 'STRICTLY fit evidence ONLY: drape, silhouette, comfort, body type. NEVER include size numbers or size up/down recommendations.' }
                  },
                  required: ['summary', 'persona_match', 'comfort', 'why', 'data_quality', 'confidence', 'detailed_evidence']
                },
                authenticity: {
                  type: 'object',
                  properties: {
                    summary: { type: 'string', description: 'Product genuineness and listing accuracy assessment' },
                    concerns: { type: 'array', items: { type: 'string' }, description: 'List of authenticity concerns if any' },
                    positive_signals: { type: 'array', items: { type: 'string' }, description: 'Positive authenticity indicators' },
                    why: { type: 'string', description: 'Brief explanation of the authenticity assessment' },
                    data_quality: { type: 'string', enum: ['solid', 'sparse'], description: 'solid = 5+ consistent reviews WITH AGREEMENT. sparse = fewer reviews, conflicting opinions, or contradictory data' },
                    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
                    detailed_evidence: { type: 'array', items: { type: 'string' }, description: 'ONLY authenticity evidence: matches listing, brand genuine, packaging authentic. NO material quality comments.' }
                  },
                  required: ['summary', 'concerns', 'positive_signals', 'why', 'data_quality', 'confidence', 'detailed_evidence']
                },
                final_recommendation: {
                  type: 'object',
                  properties: {
                    decision: { 
                      type: 'string', 
                      enum: ['purchase', 'caution', 'do_not_purchase'],
                      description: 'Final purchase recommendation' 
                    },
                    key_points: { type: 'array', items: { type: 'string' }, description: 'Maximum 3-4 high-signal bullet points supporting the decision' }
                  },
                  required: ['decision', 'key_points']
                }
              },
              required: ['size_analysis', 'material_quality', 'fit_analysis', 'authenticity', 'final_recommendation']
            }
          }
        }],
        tool_choice: { type: 'function', function: { name: 'provide_product_analysis' } }
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Too many requests. Please try again in a few minutes.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: 'You have run out of AI credits. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'AI analysis failed', details: errorText }),
        { status: aiResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    console.log('AI analysis completed');

    // Extract tool call result
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      console.error('No tool call in AI response');
      return new Response(
        JSON.stringify({ error: 'Invalid AI response format' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const analysis = JSON.parse(toolCall.function.arguments);
    
    // Post-processing: Filter evidence to ensure proper SIZE vs FIT separation
    const sizeKeywords = /\b(size|sizing|sized|s|m|l|xl|xxl|xs|small|medium|large|x-large|extra.?large|true.?to.?size|runs?\s+(small|large|big)|size\s*(up|down)|order.*bigger|order.*smaller|\d{2,})\b/i;
    
    // Filter SIZE evidence - keep only items with size-related keywords
    if (analysis.size_analysis?.detailed_evidence) {
      const originalSizeEvidence = analysis.size_analysis.detailed_evidence;
      analysis.size_analysis.detailed_evidence = originalSizeEvidence.filter((item: string) => {
        const hasSize = sizeKeywords.test(item);
        if (!hasSize) {
          console.log('Filtered out from SIZE (no size keyword):', item);
        }
        return hasSize;
      });
      
      // If we filtered out items and now have very few, mark as sparse
      if (originalSizeEvidence.length > analysis.size_analysis.detailed_evidence.length) {
        console.log(`SIZE evidence filtered: ${originalSizeEvidence.length} -> ${analysis.size_analysis.detailed_evidence.length}`);
        if (analysis.size_analysis.detailed_evidence.length < 3) {
          analysis.size_analysis.data_quality = 'sparse';
        }
      }
    }
    
    // Post-processing: Filter AUTHENTICITY evidence - broader but relevant keywords
    // Matches: photo/picture references, as shown/described, color accuracy, packaging, delivery, online vs reality
    const authenticityKeywords = /\b(authentic|genuine|fake|counterfeit|original|legit|legitimate|exactly|as\s+shown|as\s+pictured|as\s+described|as\s+expected|in\s+the\s+(picture|photo|image)|in\s+(picture|photo|image)s?|photo|picture|image|shown|described|pictured|online|in\s+person|color.{0,20}(same|match|accurate|vibrant|rich|fade|exact)|looks?\s+(great|exactly|same|like)|matches?|same\s+as|different\s+from|not\s+as|packaging|packed|delivery|delivered|shipped|wrinkle|damage|neatly|brand\s*(tag|label)|tags?|labels?|seller|wardrobe\s+upgrade|quality.{0,10}(feel|felt|instant)|pulled\s+it\s+out)\b/i;
    
    if (analysis.authenticity?.detailed_evidence) {
      const originalAuthEvidence = analysis.authenticity.detailed_evidence;
      analysis.authenticity.detailed_evidence = originalAuthEvidence.filter((item: string) => {
        const hasAuthKeyword = authenticityKeywords.test(item);
        if (!hasAuthKeyword) {
          console.log('Filtered out from AUTHENTICITY detailed_evidence:', item);
        }
        return hasAuthKeyword;
      });
    }
    
    // Filter positive_signals - only keep authenticity-related signals
    if (analysis.authenticity?.positive_signals) {
      const originalPositive = analysis.authenticity.positive_signals;
      analysis.authenticity.positive_signals = originalPositive.filter((item: string) => {
        const hasAuthKeyword = authenticityKeywords.test(item);
        if (!hasAuthKeyword) {
          console.log('Filtered out from AUTHENTICITY positive_signals:', item);
        }
        return hasAuthKeyword;
      });
    }
    
    // Filter concerns - only keep authenticity-related concerns
    if (analysis.authenticity?.concerns) {
      const originalConcerns = analysis.authenticity.concerns;
      analysis.authenticity.concerns = originalConcerns.filter((item: string) => {
        const hasAuthKeyword = authenticityKeywords.test(item);
        if (!hasAuthKeyword) {
          console.log('Filtered out from AUTHENTICITY concerns:', item);
        }
        return hasAuthKeyword;
      });
    }
    
    // Count total authenticity evidence after filtering
    const totalAuthEvidence = (analysis.authenticity?.detailed_evidence?.length || 0) + 
                              (analysis.authenticity?.positive_signals?.length || 0) + 
                              (analysis.authenticity?.concerns?.length || 0);
    if (totalAuthEvidence < 3) {
      analysis.authenticity.data_quality = 'sparse';
    }
    
    console.log('Analysis extracted:', {
      decision: analysis.final_recommendation.decision,
      sizeDataQuality: analysis.size_analysis.data_quality,
      fitDataQuality: analysis.fit_analysis.data_quality,
      authenticityDataQuality: analysis.authenticity.data_quality,
      sizeEvidenceCount: analysis.size_analysis.detailed_evidence?.length,
      authenticityEvidenceCount: analysis.authenticity.detailed_evidence?.length
    });

    // Store analysis in database (supabaseClient already created and validated at the start)

    // Insert into product_analyses table
    const { data: insertedAnalysis, error: insertError } = await supabaseClient
      .from('product_analyses')
      .insert({
        profile_id: userProfile.id,
        product_url: productData.url,
        product_name: productData.name,
        product_price: productData.price ? parseFloat(productData.price.replace(/[^\d.]/g, '')) : null,
        product_image_url: productData.imageUrl,
        brand: productData.brand,
        size_analysis: analysis.size_analysis,
        material_quality: analysis.material_quality,
        fit_analysis: analysis.fit_analysis,
        authenticity: analysis.authenticity,
        final_recommendation: analysis.final_recommendation,
        raw_product_data: productData
      })
      .select()
      .single();

    if (insertError) {
      console.error('Database insert error:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to save analysis', details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Analysis saved to database:', insertedAnalysis.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        analysis: insertedAnalysis,
        id: insertedAnalysis.id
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
