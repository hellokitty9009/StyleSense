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

    // Detect site type
    const siteInfo = detectSite(productUrl);
    console.log('Site detected:', siteInfo.type, 'Product ID:', siteInfo.productId);

    let mainPageData: any;
    let reviewsPageData: any = null;

    if (siteInfo.type === 'myntra' && siteInfo.productId) {
      // For Myntra, scrape both main product page and reviews page in parallel
      const reviewsUrl = `https://www.myntra.com/reviews/${siteInfo.productId}`;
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
            waitFor: 2000,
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
            waitFor: 2000,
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
    } else if (siteInfo.type === 'flipkart' && siteInfo.productId) {
      // For Flipkart, scrape main page with longer wait for dynamic content
      console.log('Scraping Flipkart product:', productUrl);
      
      const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: productUrl,
          formats: ['markdown', 'html'],
          onlyMainContent: false, // Flipkart needs full page for specs
          waitFor: 3000, // Longer wait for Flipkart's dynamic content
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
      console.log('Flipkart product page scraped successfully');
    } else {
      // For other sites, scrape single URL with generic settings
      console.log('Calling Firecrawl API for:', siteInfo.type);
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
      console.log('Firecrawl response received for:', siteInfo.type);
    }

    // Extract product data from the scraped content
    const markdown = mainPageData.data?.markdown || '';
    const html = mainPageData.data?.html || '';
    const metadata = mainPageData.data?.metadata || {};

    // Extract reviews based on site type
    let reviews = extractReviews(markdown, html, siteInfo.type);

    // If we have reviews page data for Myntra, extract and merge reviews
    if (reviewsPageData) {
      const reviewsMarkdown = reviewsPageData.data?.markdown || '';
      const reviewsHtml = reviewsPageData.data?.html || '';
      const reviewsFromPage = extractReviews(reviewsMarkdown, reviewsHtml, 'myntra');
      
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
      name: metadata.title || extractProductName(markdown, html, siteInfo.type),
      price: extractPrice(markdown, html, siteInfo.type),
      brand: extractBrand(markdown, html, siteInfo.type),
      imageUrl: metadata.ogImage || metadata.image || extractFirstImage(html),
      description: metadata.description || extractDescription(markdown),
      reviews,
      specs: extractSpecs(markdown, html, siteInfo.type),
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
        siteType: siteInfo.type,
        productId: siteInfo.productId,
        reviewsPageScraped: !!reviewsPageData,
        reviewsExtracted: reviews.length,
        mainPageUrl: productUrl,
        reviewsPageUrl: reviewsPageData && siteInfo.type === 'myntra' ? `https://www.myntra.com/reviews/${siteInfo.productId}` : null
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

type SiteType = 'myntra' | 'flipkart' | 'amazon' | 'ajio' | 'nykaa' | 'generic';

interface SiteInfo {
  type: SiteType;
  productId: string | null;
}

function detectSite(url: string): SiteInfo {
  // Myntra: https://www.myntra.com/jeans/roadster/name/28749636/buy
  if (url.includes('myntra.com')) {
    const match = url.match(/myntra\.com\/[^/]+\/[^/]+\/[^/]+\/(\d+)/);
    return { type: 'myntra', productId: match ? match[1] : null };
  }
  
  // Flipkart: https://www.flipkart.com/product-name/p/itm123abc
  if (url.includes('flipkart.com')) {
    const match = url.match(/\/p\/([a-zA-Z0-9]+)/);
    return { type: 'flipkart', productId: match ? match[1] : null };
  }
  
  // Amazon: https://www.amazon.in/dp/B0123ABC or /gp/product/B0123ABC
  if (url.includes('amazon.')) {
    const match = url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]+)/);
    return { type: 'amazon', productId: match ? match[1] : null };
  }
  
  // AJIO: https://www.ajio.com/brand/product/p/123456
  if (url.includes('ajio.com')) {
    const match = url.match(/\/p\/(\d+)/);
    return { type: 'ajio', productId: match ? match[1] : null };
  }
  
  // Nykaa: https://www.nykaa.com/product/p/123456
  if (url.includes('nykaa.com')) {
    const match = url.match(/\/p\/(\d+)/);
    return { type: 'nykaa', productId: match ? match[1] : null };
  }
  
  return { type: 'generic', productId: null };
}

function extractMyntraProductId(url: string): string | null {
  // Match Myntra product URLs like:
  // https://www.myntra.com/jeans/roadster/the-lifestyle-co-men-pure-cotton-baggy-fit-denim-jeans/28749636/buy
  // Extract the product ID (28749636)
  const myntraPattern = /myntra\.com\/[^/]+\/[^/]+\/[^/]+\/(\d+)/;
  const match = url.match(myntraPattern);
  return match ? match[1] : null;
}

function extractProductName(markdown: string, html: string, siteType: SiteType = 'generic'): string {
  // Try to find product name in markdown (usually in heading)
  const headingMatch = markdown.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1];

  // Try to find in HTML title or h1
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match) return h1Match[1];

  return 'Product';
}

function extractPrice(markdown: string, html: string, siteType: SiteType = 'generic'): string | null {
  // Look for price patterns (₹, Rs, INR)
  const pricePatterns = [
    /₹\s*[\d,]+/,
    /Rs\.?\s*[\d,]+/i,
    /INR\s*[\d,]+/i,
    /Price:\s*₹?\s*[\d,]+/i,
  ];

  // Flipkart-specific: Look for selling price
  if (siteType === 'flipkart') {
    const flipkartPrice = markdown.match(/₹[\d,]+/) || html.match(/class="[^"]*price[^"]*"[^>]*>₹([\d,]+)/i);
    if (flipkartPrice) return flipkartPrice[0];
  }

  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern) || html.match(pattern);
    if (match) return match[0];
  }

  return null;
}

function extractBrand(markdown: string, html: string, siteType: SiteType = 'generic'): string | null {
  // Flipkart-specific brand extraction
  if (siteType === 'flipkart') {
    // Flipkart often has brand in first link or bold text
    const flipkartBrand = markdown.match(/^\[([A-Z][a-zA-Z\s&]+)\]/m) ||
                          markdown.match(/^##?\s*\[?([A-Z][a-zA-Z\s&]+)\]?/m);
    if (flipkartBrand) return flipkartBrand[1].trim();
  }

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

function extractReviews(markdown: string, html: string, siteType: SiteType = 'generic'): Array<{text: string, rating?: number}> {
  const reviews: Array<{text: string, rating?: number}> = [];
  
  if (siteType === 'myntra') {
    // Myntra-specific review extraction
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      // Skip navigation, headers, buttons, metadata, and short content
      if (
        trimmed.length < 50 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.startsWith('**Rs.') ||
        trimmed.includes('SORT BY') ||
        trimmed.includes('FILTER BY') ||
        trimmed.includes('Customer Photos') ||
        trimmed.includes('What Customers Said') ||
        trimmed.includes('View All Reviews') ||
        trimmed.includes('Write a Review') ||
        trimmed.match(/^\d+\s+\d+$/) ||
        trimmed.match(/^https?:/) ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^\*\*\d+\*\*$/)
      ) {
        continue;
      }
      
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/(\d)\s*$/);
      if (ratingMatch) {
        rating = parseInt(ratingMatch[1]);
      } else {
        const starMatch = trimmed.match(/★+/);
        if (starMatch) {
          rating = starMatch[0].length;
        }
      }
      
      let reviewText = trimmed
        .replace(/\s*\d\s*$/, '')
        .replace(/★+/g, '')
        .trim();
      
      const lines = reviewText.split('\n').filter(l => l.trim());
      if (lines.length > 1 && lines[lines.length - 1].length < 50) {
        lines.pop();
        reviewText = lines.join(' ').trim();
      }
      
      if (reviewText.length > 50 && !reviewText.match(/^[\d\s\*\[\]]+$/)) {
        reviews.push({ text: reviewText, rating });
      }
    }
  } else if (siteType === 'flipkart') {
    // Flipkart-specific review extraction
    // Look for review patterns in markdown
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      // Skip short content, navigation, headers
      if (
        trimmed.length < 30 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.includes('ADD TO CART') ||
        trimmed.includes('BUY NOW') ||
        trimmed.includes('Specifications') ||
        trimmed.includes('Seller') ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^₹/) ||
        trimmed.match(/^\d+%\s*off/i)
      ) {
        continue;
      }
      
      // Look for rating pattern (e.g., "5 ★" or "★★★★★")
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/^(\d)\s*★/) || trimmed.match(/★+/);
      if (ratingMatch) {
        if (ratingMatch[1]) {
          rating = parseInt(ratingMatch[1]);
        } else {
          rating = ratingMatch[0].length;
        }
      }
      
      // Check if this looks like a review (has enough words, mentions product aspects)
      const reviewIndicators = ['quality', 'product', 'fit', 'size', 'good', 'bad', 'nice', 'excellent', 'poor', 'worth', 'recommend', 'bought', 'purchase'];
      const lowerText = trimmed.toLowerCase();
      const isLikelyReview = reviewIndicators.some(indicator => lowerText.includes(indicator)) || rating !== undefined;
      
      if (isLikelyReview && trimmed.length > 30) {
        let reviewText = trimmed
          .replace(/^\d\s*★\s*/, '')
          .replace(/★+/g, '')
          .replace(/READ MORE/gi, '')
          .trim();
        
        if (reviewText.length > 20) {
          reviews.push({ text: reviewText, rating });
        }
      }
    }
  } else {
    // Generic review extraction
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

function extractSpecs(markdown: string, html: string, siteType: SiteType = 'generic'): Record<string, string> {
  const specs: Record<string, string> = {};
  
  // Flipkart-specific: Look for specifications section
  if (siteType === 'flipkart') {
    // Flipkart has specs in table format or key-value pairs
    const specSection = markdown.match(/Specifications([\s\S]*?)(?=##|Reviews|$)/i);
    if (specSection) {
      const specLines = specSection[1].split('\n');
      for (const line of specLines) {
        const kvMatch = line.match(/^\s*([^|:]+)[:|]\s*(.+)$/);
        if (kvMatch && kvMatch[1].trim().length < 50) {
          specs[kvMatch[1].trim()] = kvMatch[2].trim();
        }
      }
    }
  }
  
  // Generic spec extraction
  const specPatterns = [
    /(?:^|\n)\*?\*?([^:\n]+):\s*([^\n]+)/g,
    /\|([^|]+)\|([^|]+)\|/g,
  ];

  for (const pattern of specPatterns) {
    let match;
    while ((match = pattern.exec(markdown)) !== null) {
      const key = match[1]?.trim();
      const value = match[2]?.trim();
      if (key && value && key.length < 50 && !specs[key]) {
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
