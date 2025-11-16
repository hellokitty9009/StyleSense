import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const { productUrl } = await req.json();
    console.log('Scraping product URL:', productUrl);

    if (!productUrl) {
      return new Response(
        JSON.stringify({ error: 'Product URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate URL format
    try {
      new URL(productUrl);
    } catch {
      return new Response(
        JSON.stringify({ error: 'Invalid URL format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
    if (!FIRECRAWL_API_KEY) {
      console.error('FIRECRAWL_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Scraping service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Calling Firecrawl API...');
    const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: productUrl,
        formats: ['markdown', 'html'],
        onlyMainContent: true,
        waitFor: 2000, // Wait for dynamic content to load
      }),
    });

    if (!firecrawlResponse.ok) {
      const errorText = await firecrawlResponse.text();
      console.error('Firecrawl API error:', firecrawlResponse.status, errorText);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to scrape product page. The website may be blocking automated access.',
          details: errorText 
        }),
        { status: firecrawlResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const firecrawlData = await firecrawlResponse.json();
    console.log('Firecrawl response received');

    // Extract product data from the scraped content
    const markdown = firecrawlData.data?.markdown || '';
    const html = firecrawlData.data?.html || '';
    const metadata = firecrawlData.data?.metadata || {};

    // Try to extract product details from metadata and content
    const productData = {
      url: productUrl,
      name: metadata.title || extractProductName(markdown, html),
      price: extractPrice(markdown, html),
      brand: extractBrand(markdown, html),
      imageUrl: metadata.ogImage || metadata.image || extractFirstImage(html),
      description: metadata.description || extractDescription(markdown),
      reviews: extractReviews(markdown, html),
      specs: extractSpecs(markdown, html),
      faqs: extractFAQs(markdown, html),
      rawContent: {
        markdown,
        html: html.substring(0, 50000), // Limit HTML size
      }
    };

    console.log('Product data extracted:', {
      name: productData.name,
      price: productData.price,
      brand: productData.brand,
      reviewCount: productData.reviews.length
    });

    return new Response(
      JSON.stringify({ success: true, productData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in scrape-product:', error);
    return new Response(
      JSON.stringify({ 
        error: 'An unexpected error occurred while scraping',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// Helper functions to extract data from scraped content

function extractProductName(markdown: string, html: string): string {
  // Try to find product name in markdown (usually in heading)
  const headingMatch = markdown.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1];

  // Try to find in HTML title or h1
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match) return h1Match[1];

  return 'Product';
}

function extractPrice(markdown: string, html: string): string | null {
  // Look for price patterns (₹, Rs, INR)
  const pricePatterns = [
    /₹\s*[\d,]+/,
    /Rs\.?\s*[\d,]+/i,
    /INR\s*[\d,]+/i,
    /Price:\s*₹?\s*[\d,]+/i,
  ];

  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern) || html.match(pattern);
    if (match) return match[0];
  }

  return null;
}

function extractBrand(markdown: string, html: string): string | null {
  // Look for brand mentions
  const brandMatch = markdown.match(/Brand:\s*([^\n]+)/i) || 
                     markdown.match(/by\s+([A-Z][a-zA-Z\s&]+)/);
  if (brandMatch) return brandMatch[1].trim();

  return null;
}

function extractFirstImage(html: string): string | null {
  const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return imgMatch ? imgMatch[1] : null;
}

function extractDescription(markdown: string): string {
  // Get first paragraph or first 300 characters
  const paragraphs = markdown.split('\n\n').filter(p => p.trim() && !p.startsWith('#'));
  return paragraphs[0]?.substring(0, 300) || '';
}

function extractReviews(markdown: string, html: string): Array<{text: string, rating?: number}> {
  const reviews: Array<{text: string, rating?: number}> = [];
  
  // Look for review sections
  const reviewSectionMatch = markdown.match(/##?\s*Reviews?([\s\S]*?)(?=##|$)/i);
  if (reviewSectionMatch) {
    const reviewSection = reviewSectionMatch[1];
    // Split by common review delimiters
    const reviewTexts = reviewSection.split(/\n(?=-|\*|\d\.)/);
    reviewTexts.forEach(text => {
      const cleaned = text.trim();
      if (cleaned.length > 20) {
        reviews.push({ text: cleaned });
      }
    });
  }

  return reviews;
}

function extractSpecs(markdown: string, html: string): Record<string, string> {
  const specs: Record<string, string> = {};
  
  // Look for specification tables or lists
  const specPatterns = [
    /(?:^|\n)\*?\*?([^:\n]+):\s*([^\n]+)/g,
    /\|([^|]+)\|([^|]+)\|/g,
  ];

  for (const pattern of specPatterns) {
    let match;
    while ((match = pattern.exec(markdown)) !== null) {
      const key = match[1]?.trim();
      const value = match[2]?.trim();
      if (key && value && key.length < 50) {
        specs[key] = value;
      }
    }
  }

  return specs;
}

function extractFAQs(markdown: string, html: string): Array<{question: string, answer: string}> {
  const faqs: Array<{question: string, answer: string}> = [];
  
  // Look for FAQ sections
  const faqSectionMatch = markdown.match(/##?\s*(?:FAQ|Frequently Asked Questions)([\s\S]*?)(?=##|$)/i);
  if (faqSectionMatch) {
    const faqSection = faqSectionMatch[1];
    // Match Q&A patterns
    const qaPattern = /(?:Q:|Question:)\s*([^\n]+)\s*(?:A:|Answer:)\s*([^\n]+)/gi;
    let match;
    while ((match = qaPattern.exec(faqSection)) !== null) {
      faqs.push({
        question: match[1].trim(),
        answer: match[2].trim()
      });
    }
  }

  return faqs;
}
