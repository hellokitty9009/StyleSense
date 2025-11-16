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

    // Check if this is a Myntra URL and extract product ID
    const productId = extractMyntraProductId(productUrl);
    const reviewsUrl = productId ? `https://www.myntra.com/reviews/${productId}` : null;

    console.log('Product ID:', productId || 'Not Myntra');
    if (reviewsUrl) {
      console.log('Reviews URL:', reviewsUrl);
    }

    // Scrape main product page and reviews page in parallel (if Myntra)
    const scrapePromises: Promise<any>[] = [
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
          waitFor: 2000,
        }),
      })
    ];

    // Add reviews page scrape if this is Myntra
    if (reviewsUrl) {
      scrapePromises.push(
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
            waitFor: 2000,
          }),
        })
      );
    }

    const responses = await Promise.all(scrapePromises);
    const [mainPageResponse, reviewsPageResponse] = responses;

    // Process main page response
    if (!mainPageResponse.ok) {
      const errorText = await mainPageResponse.text();
      console.error('Firecrawl API error (main page):', mainPageResponse.status, errorText);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to scrape product page. The website may be blocking automated access.',
          details: errorText 
        }),
        { status: mainPageResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const mainPageData = await mainPageResponse.json();
    console.log('Main page scraped successfully');

    // Process reviews page response (if applicable)
    let reviewsPageData = null;
    if (reviewsPageResponse) {
      if (reviewsPageResponse.ok) {
        reviewsPageData = await reviewsPageResponse.json();
        console.log('Reviews page scraped successfully');
      } else {
        console.warn('Reviews page scraping failed, using main page reviews only');
      }
    }

    // Extract product data from main page
    const mainMarkdown = mainPageData.data?.markdown || '';
    const mainHtml = mainPageData.data?.html || '';
    const metadata = mainPageData.data?.metadata || {};

    const productData = {
      url: productUrl,
      name: metadata.title || extractProductName(mainMarkdown, mainHtml),
      price: extractPrice(mainMarkdown, mainHtml),
      brand: extractBrand(mainMarkdown, mainHtml),
      imageUrl: metadata.ogImage || metadata.image || extractFirstImage(mainHtml),
      description: metadata.description || extractDescription(mainMarkdown),
      reviews: extractReviews(mainMarkdown, mainHtml),
      specs: extractSpecs(mainMarkdown, mainHtml),
      faqs: extractFAQs(mainMarkdown, mainHtml),
      rawContent: {
        markdown: mainMarkdown,
        html: mainHtml.substring(0, 50000),
      }
    };

    // Merge comprehensive reviews from reviews page (if available)
    if (reviewsPageData?.success) {
      const reviewsMarkdown = reviewsPageData.data?.markdown || '';
      const reviewsHtml = reviewsPageData.data?.html || '';
      const comprehensiveReviews = extractReviews(reviewsMarkdown, reviewsHtml);
      
      console.log(`Extracted ${comprehensiveReviews.length} reviews from reviews page`);
      
      // Use reviews page data if it has more reviews
      if (comprehensiveReviews.length > productData.reviews.length) {
        productData.reviews = comprehensiveReviews;
        console.log(`Using ${comprehensiveReviews.length} reviews from reviews page`);
      }
    }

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
  // Matches: https://www.myntra.com/.../28749636/...
  // Or: https://www.myntra.com/reviews/28749636
  const match = url.match(/\/(\d{8})(?:\/|$)/);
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

function extractReviews(markdown: string, html: string): Array<{text?: string, comment?: string, rating?: number, verified?: boolean, date?: string, title?: string}> {
  const reviews: Array<{text?: string, comment?: string, rating?: number, verified?: boolean, date?: string, title?: string}> = [];
  
  // Strategy 1: Extract from markdown structure (reviews page format)
  const reviewBlocks = markdown.split(/\n(?=Rating:|\d+\s*\/\s*5|★)/);
  
  for (const block of reviewBlocks) {
    const ratingMatch = block.match(/(?:Rating:|★)\s*(\d+(?:\.\d+)?)\s*(?:\/\s*5)?/i);
    const titleMatch = block.match(/^([^\n]+)$/m);
    const commentMatch = block.match(/(?:Review|Comment):\s*(.+?)(?:\n|$)/s);
    const verifiedMatch = block.match(/verified purchase/i);
    const dateMatch = block.match(/(\d{1,2}\s+\w+\s+\d{4})/);
    
    if (ratingMatch || block.length > 50) {
      const review: any = {};
      
      if (ratingMatch) {
        review.rating = parseFloat(ratingMatch[1]);
      }
      
      if (titleMatch) {
        review.title = titleMatch[1].trim();
      }
      
      const comment = commentMatch?.[1]?.trim() || block.substring(0, 300).trim();
      if (comment && comment.length > 20) {
        review.comment = comment;
        review.text = comment; // For backward compatibility
      }
      
      if (verifiedMatch) {
        review.verified = true;
      }
      
      if (dateMatch) {
        review.date = dateMatch[1];
      }
      
      // Only add if we have meaningful content
      if (review.rating || (review.comment && review.comment.length > 20)) {
        reviews.push(review);
      }
    }
  }
  
  // Strategy 2: Extract from HTML structure (Myntra-specific classes)
  if (reviews.length < 5) {
    const htmlReviewPattern = /<div[^>]*class="[^"]*review[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let match;
    
    while ((match = htmlReviewPattern.exec(html)) !== null) {
      const reviewHtml = match[1];
      const ratingMatch = reviewHtml.match(/(\d+(?:\.\d+)?)\s*(?:\/\s*5|\*|★)/);
      
      if (ratingMatch) {
        const comment = reviewHtml.replace(/<[^>]+>/g, ' ').trim().substring(0, 300);
        if (comment.length > 20) {
          reviews.push({
            rating: parseFloat(ratingMatch[1]),
            comment: comment,
            text: comment,
            verified: /verified/i.test(reviewHtml),
          });
        }
      }
    }
  }
  
  // Strategy 3: Look for review sections in markdown
  if (reviews.length < 3) {
    const reviewSectionMatch = markdown.match(/##?\s*Reviews?([\s\S]*?)(?=##|$)/i);
    if (reviewSectionMatch) {
      const reviewSection = reviewSectionMatch[1];
      const reviewTexts = reviewSection.split(/\n(?=-|\*|\d\.)/);
      reviewTexts.forEach(text => {
        const cleaned = text.trim();
        if (cleaned.length > 20) {
          reviews.push({ 
            text: cleaned,
            comment: cleaned 
          });
        }
      });
    }
  }

  console.log(`Total reviews extracted: ${reviews.length}`);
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
