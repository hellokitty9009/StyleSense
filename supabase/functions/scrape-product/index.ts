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

    // Check if this is a Myntra product URL
    const myntraProductId = extractMyntraProductId(productUrl);
    const isMyntra = myntraProductId !== null;
    
    console.log('Is Myntra product:', isMyntra, 'Product ID:', myntraProductId);

    let mainPageData: any;
    let reviewsPageData: any = null;

    if (isMyntra && myntraProductId) {
      // For Myntra, scrape both main product page and reviews page in parallel
      const reviewsUrl = `https://www.myntra.com/reviews/${myntraProductId}`;
      console.log('Scraping Myntra product + reviews:', productUrl, reviewsUrl);

      const [mainResponse, reviewsResponse] = await Promise.allSettled([
        fetch('https://api.firecrawl.dev/v1/scrape', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: productUrl,
            formats: ['markdown', 'html'],
            onlyMainContent: true,
            waitFor: 3000,
          }),
        }),
        fetch('https://api.firecrawl.dev/v1/scrape', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: reviewsUrl,
            formats: ['markdown', 'html'],
            onlyMainContent: true,
            waitFor: 5000,
            actions: [
              { type: 'wait', milliseconds: 2000 },
              { type: 'scroll', direction: 'down', amount: 3000 },
              { type: 'wait', milliseconds: 2000 },
              { type: 'scroll', direction: 'down', amount: 3000 },
              { type: 'wait', milliseconds: 2000 },
              { type: 'scroll', direction: 'down', amount: 3000 },
              { type: 'wait', milliseconds: 2000 },
            ],
          }),
        }),
      ]);

      // Handle main page response
      if (mainResponse.status === 'fulfilled' && mainResponse.value.ok) {
        mainPageData = await mainResponse.value.json();
        console.log('Main product page scraped successfully');
      } else {
        console.error('Failed to scrape main product page');
        return new Response(
          JSON.stringify({ 
            error: 'Failed to scrape product page',
            details: mainResponse.status === 'rejected' ? mainResponse.reason : 'API error'
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Handle reviews page response (fallback if it fails)
      if (reviewsResponse.status === 'fulfilled' && reviewsResponse.value.ok) {
        reviewsPageData = await reviewsResponse.value.json();
        console.log('Reviews page scraped successfully');
      } else {
        console.warn('Failed to scrape reviews page, continuing with main page data only');
      }
    } else {
      // For non-Myntra products, scrape single URL
      console.log('Calling Firecrawl API for single URL...');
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
          waitFor: 2000,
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

      mainPageData = await firecrawlResponse.json();
      console.log('Firecrawl response received');
    }

    // Extract product data from the scraped content
    const markdown = mainPageData.data?.markdown || '';
    const html = mainPageData.data?.html || '';
    const metadata = mainPageData.data?.metadata || {};

    // Extract reviews from main page
    let reviews = extractReviews(markdown, html, isMyntra);

    // If we have reviews page data for Myntra, extract and merge reviews
    if (reviewsPageData) {
      const reviewsMarkdown = reviewsPageData.data?.markdown || '';
      const reviewsHtml = reviewsPageData.data?.html || '';
      const reviewsFromPage = extractReviews(reviewsMarkdown, reviewsHtml, true);
      
      if (reviewsFromPage.length > 0) {
        console.log(`Extracted ${reviewsFromPage.length} reviews from reviews page`);
        reviews = reviewsFromPage; // Replace with full reviews from dedicated page
        
        // Log review extraction summary
        console.log('Reviews extraction summary:', {
          source: 'reviews page',
          totalReviews: reviews.length,
          reviewsWithRatings: reviews.filter(r => r.rating).length,
          averageReviewLength: reviews.length > 0 
            ? Math.round(reviews.reduce((sum, r) => sum + r.text.length, 0) / reviews.length)
            : 0
        });
      }
    }

    // Try to extract product details from metadata and content
    const productData = {
      url: productUrl,
      name: metadata.title || extractProductName(markdown, html),
      price: extractPrice(markdown, html),
      brand: extractBrand(markdown, html),
      imageUrl: metadata.ogImage || metadata.image || extractFirstImage(html),
      description: metadata.description || extractDescription(markdown),
      reviews,
      specs: extractSpecs(markdown, html),
      faqs: extractFAQs(markdown, html),
      rawContent: {
        mainPage: {
          markdown,
          html: html.substring(0, 50000),
          scrapedAt: new Date().toISOString()
        },
        reviewsPage: reviewsPageData ? {
          markdown: reviewsPageData.data?.markdown || '',
          html: reviewsPageData.data?.html?.substring(0, 50000) || '',
          scrapedAt: new Date().toISOString()
        } : null
      },
      scrapingMetadata: {
        isMyntra,
        productId: myntraProductId,
        reviewsPageScraped: !!reviewsPageData,
        reviewsExtracted: reviews.length,
        mainPageUrl: productUrl,
        reviewsPageUrl: reviewsPageData ? `https://www.myntra.com/reviews/${myntraProductId}` : null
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

function extractMyntraProductId(url: string): string | null {
  // Match Myntra product URLs like:
  // https://www.myntra.com/jeans/roadster/the-lifestyle-co-men-pure-cotton-baggy-fit-denim-jeans/28749636/buy
  // Extract the product ID (28749636)
  const myntraPattern = /myntra\.com\/[^/]+\/[^/]+\/[^/]+\/(\d+)/;
  const match = url.match(myntraPattern);
  return match ? match[1] : null;
}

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

function extractReviews(markdown: string, html: string, isMyntra = false): Array<{text: string, rating?: number}> {
  const reviews: Array<{text: string, rating?: number}> = [];
  
  if (isMyntra) {
    // Myntra-specific review extraction
    // Split by double newlines to get potential review blocks
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      // Skip navigation, headers, buttons, metadata, and short content
      if (
        trimmed.length < 50 || // Too short to be a review
        trimmed.startsWith('|') || // Table/link
        trimmed.startsWith('[') || // Link like [All Reviews]
        trimmed.startsWith('**Rs.') || // Price
        trimmed.includes('SORT BY') ||
        trimmed.includes('FILTER BY') ||
        trimmed.includes('Customer Photos') ||
        trimmed.includes('What Customers Said') ||
        trimmed.includes('View All Reviews') ||
        trimmed.includes('Write a Review') ||
        trimmed.match(/^\d+\s+\d+$/) || // Like counts "14 1"
        trimmed.match(/^https?:/) || // URLs
        trimmed.match(/^#+\s/) || // Headers
        trimmed.match(/^\*\*\d+\*\*$/) // Bold numbers like **5**
      ) {
        continue;
      }
      
      // Extract rating if present (look for digit at the end or star pattern)
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/(\d)\s*$/);
      if (ratingMatch) {
        rating = parseInt(ratingMatch[1]);
      } else {
        // Look for star ratings
        const starMatch = trimmed.match(/★+/);
        if (starMatch) {
          rating = starMatch[0].length;
        }
      }
      
      // Clean the review text
      let reviewText = trimmed
        .replace(/\s*\d\s*$/, '') // Remove rating digit at end
        .replace(/★+/g, '') // Remove stars
        .trim();
      
      // Remove author/date line (typically short line at end)
      const lines = reviewText.split('\n').filter(l => l.trim());
      if (lines.length > 1 && lines[lines.length - 1].length < 50) {
        lines.pop(); // Remove last line (likely author/date)
        reviewText = lines.join(' ').trim();
      }
      
      // Final validation - must be substantial text
      if (reviewText.length > 50 && !reviewText.match(/^[\d\s\*\[\]]+$/)) {
        reviews.push({ 
          text: reviewText,
          rating 
        });
      }
    }
  } else {
    // Generic review extraction for non-Myntra sites
    const reviewSectionMatch = markdown.match(/##?\s*Reviews?([\s\S]*?)(?=##|$)/i);
    if (reviewSectionMatch) {
      const reviewSection = reviewSectionMatch[1];
      const reviewTexts = reviewSection.split(/\n(?=-|\*|\d\.)/);
      reviewTexts.forEach(text => {
        const cleaned = text.trim();
        if (cleaned.length > 20) {
          reviews.push({ text: cleaned });
        }
      });
    }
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
