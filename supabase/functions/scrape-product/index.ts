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
} else if (siteInfo.type === 'amazon' && siteInfo.productId) {
      // For Amazon, scrape both main product page and reviews page in parallel
      // ASIN is the productId for Amazon
      const asin = siteInfo.productId;
      const reviewsUrl = `https://www.amazon.com/product-reviews/${asin}`;
      console.log('Scraping Amazon product + reviews:', productUrl, reviewsUrl);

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
            onlyMainContent: false, // Amazon needs full page for specs
            waitFor: 4000, // Longer wait for Amazon's heavy dynamic content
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
            onlyMainContent: true, // Reviews page - focus on content
            waitFor: 3000,
          }),
        }),
      ]);

      // Handle main page response
      if (mainResponse.status === 'fulfilled' && mainResponse.value.ok) {
        mainPageData = await mainResponse.value.json();
        console.log('Amazon main product page scraped successfully');
      } else {
        console.error('Failed to scrape Amazon main product page');
        return new Response(
          JSON.stringify({ 
            error: 'Failed to scrape product page. The website may be blocking automated access.',
            details: mainResponse.status === 'rejected' ? mainResponse.reason : 'API error'
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Handle reviews page response (fallback if it fails)
      if (reviewsResponse.status === 'fulfilled' && reviewsResponse.value.ok) {
        reviewsPageData = await reviewsResponse.value.json();
        console.log('Amazon reviews page scraped successfully');
      } else {
        console.warn('Failed to scrape Amazon reviews page, continuing with main page data only');
      }
    } else if (siteInfo.type === 'ajio' && siteInfo.productId) {
      // For AJIO, scrape with settings optimized for their SPA
      console.log('Scraping AJIO product:', productUrl);
      
      const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: productUrl,
          formats: ['markdown', 'html'],
          onlyMainContent: false,
          waitFor: 3000,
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
      console.log('AJIO product page scraped successfully');
    } else if (siteInfo.type === 'nykaa' && siteInfo.productId) {
      // For Nykaa, scrape with settings for their product pages
      console.log('Scraping Nykaa product:', productUrl);
      
      const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: productUrl,
          formats: ['markdown', 'html'],
          onlyMainContent: false,
          waitFor: 3000,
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
      console.log('Nykaa product page scraped successfully');
    } else if (siteInfo.type === 'everlane' && siteInfo.productId) {
      // For Everlane, scrape with settings optimized for their React SPA
      // Reviews are paginated - we get the first page and wait for JS to load
      console.log('Scraping Everlane product:', productUrl);
      
      const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: productUrl,
          formats: ['markdown', 'html'],
          onlyMainContent: false, // Need full page for reviews section
          waitFor: 4000, // Longer wait for Everlane's dynamic content and reviews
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
      console.log('Everlane product page scraped successfully');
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

    // If we have reviews page data, extract and merge reviews
    if (reviewsPageData) {
      const reviewsMarkdown = reviewsPageData.data?.markdown || '';
      const reviewsHtml = reviewsPageData.data?.html || '';
      // Use the same site type for review extraction
      const reviewsFromPage = extractReviews(reviewsMarkdown, reviewsHtml, siteInfo.type);
      
      if (reviewsFromPage.length > 0) {
        console.log(`Extracted ${reviewsFromPage.length} reviews from reviews page`);
        reviews = reviewsFromPage; // Replace with full reviews from dedicated page
        
        // Log review extraction summary
        console.log('Reviews extraction summary:', {
          source: 'reviews page',
          siteType: siteInfo.type,
          totalReviews: reviews.length,
          reviewsWithRatings: reviews.filter(r => r.rating).length,
          averageReviewLength: reviews.length > 0 
            ? Math.round(reviews.reduce((sum, r) => sum + r.text.length, 0) / reviews.length)
            : 0
        });
      }
    }

    // Extract Amazon-specific data: bullet features, images, size info
    let bulletFeatures: string[] = [];
    let productImages: string[] = [];
    let sizeInfo: string | null = null;
    let reviewCount: string | null = null;
    let overallRating: string | null = null;

    if (siteInfo.type === 'amazon') {
      bulletFeatures = extractAmazonBullets(markdown, html);
      productImages = extractAmazonImages(html);
      sizeInfo = extractAmazonSizeInfo(markdown, html);
      reviewCount = extractAmazonReviewCount(markdown, html);
      overallRating = extractAmazonRating(markdown, html);
      
      console.log('Amazon-specific data extracted:', {
        bulletFeatures: bulletFeatures.length,
        productImages: productImages.length,
        sizeInfo: sizeInfo ? 'found' : 'not found',
        reviewCount,
        overallRating
      });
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
      // Amazon-specific fields
      bulletFeatures: siteInfo.type === 'amazon' ? bulletFeatures : undefined,
      productImages: siteInfo.type === 'amazon' ? productImages : undefined,
      sizeInfo: siteInfo.type === 'amazon' ? sizeInfo : undefined,
      reviewCount: siteInfo.type === 'amazon' ? reviewCount : undefined,
      overallRating: siteInfo.type === 'amazon' ? overallRating : undefined,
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
        reviewsPageUrl: reviewsPageData ? (
          siteInfo.type === 'myntra' ? `https://www.myntra.com/reviews/${siteInfo.productId}` :
          siteInfo.type === 'amazon' ? `https://www.amazon.com/product-reviews/${siteInfo.productId}` : null
        ) : null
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

type SiteType = 'myntra' | 'flipkart' | 'amazon' | 'ajio' | 'nykaa' | 'everlane' | 'generic';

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
  
  // Everlane: https://www.everlane.com/products/product-name
  if (url.includes('everlane.com')) {
    const match = url.match(/\/products\/([a-zA-Z0-9-]+)/);
    return { type: 'everlane', productId: match ? match[1] : null };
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
  // Site-specific name extraction
  if (siteType === 'amazon') {
    // Amazon product title is usually in span#productTitle
    const amazonTitle = html.match(/<span[^>]*id="productTitle"[^>]*>([^<]+)<\/span>/i);
    if (amazonTitle) return amazonTitle[1].trim();
  }
  
  if (siteType === 'ajio') {
    // AJIO has product name in specific class
    const ajioTitle = html.match(/<h1[^>]*class="[^"]*prod-name[^"]*"[^>]*>([^<]+)<\/h1>/i) ||
                      markdown.match(/^#\s+(.+)$/m);
    if (ajioTitle) return ajioTitle[1].trim();
  }
  
  if (siteType === 'nykaa') {
    // Nykaa product name extraction
    const nykaaTitle = html.match(/<h1[^>]*class="[^"]*product-title[^"]*"[^>]*>([^<]+)<\/h1>/i) ||
                       markdown.match(/^#\s+(.+)$/m);
    if (nykaaTitle) return nykaaTitle[1].trim();
  }
  
  if (siteType === 'everlane') {
    // Everlane product name - usually in h1 or data-testid="product-title"
    const everlaneTitle = html.match(/<h1[^>]*>([^<]+)<\/h1>/i) ||
                          html.match(/data-testid="product-title"[^>]*>([^<]+)</i) ||
                          markdown.match(/^#\s+(.+)$/m);
    if (everlaneTitle) return everlaneTitle[1].trim();
  }

  // Try to find product name in markdown (usually in heading)
  const headingMatch = markdown.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1];

  // Try to find in HTML title or h1
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match) return h1Match[1];

  return 'Product';
}

function extractPrice(markdown: string, html: string, siteType: SiteType = 'generic'): string | null {
  // Site-specific price extraction
  if (siteType === 'amazon') {
    // Amazon has multiple price formats - look for the main price
    const amazonPrice = html.match(/class="[^"]*a-price-whole[^"]*"[^>]*>([\d,]+)</) ||
                        html.match(/class="[^"]*priceBlockBuyingPriceString[^"]*"[^>]*>₹([\d,]+)/) ||
                        markdown.match(/₹[\d,]+(?:\.\d{2})?/);
    if (amazonPrice) {
      const price = amazonPrice[1] || amazonPrice[0];
      return price.startsWith('₹') ? price : `₹${price}`;
    }
  }
  
  if (siteType === 'ajio') {
    // AJIO price extraction
    const ajioPrice = html.match(/class="[^"]*prod-sp[^"]*"[^>]*>₹([\d,]+)</) ||
                      markdown.match(/₹[\d,]+/);
    if (ajioPrice) {
      const price = ajioPrice[1] || ajioPrice[0];
      return price.startsWith('₹') ? price : `₹${price}`;
    }
  }
  
  if (siteType === 'nykaa') {
    // Nykaa price extraction
    const nykaaPrice = html.match(/class="[^"]*final-price[^"]*"[^>]*>₹([\d,]+)</) ||
                       html.match(/class="[^"]*selling-price[^"]*"[^>]*>₹([\d,]+)</) ||
                       markdown.match(/₹[\d,]+/);
    if (nykaaPrice) {
      const price = nykaaPrice[1] || nykaaPrice[0];
      return price.startsWith('₹') ? price : `₹${price}`;
    }
  }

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
  
  // Everlane-specific: USD prices - prioritize sale price
  if (siteType === 'everlane') {
    // Look for sale price patterns first (these come after original price)
    // Pattern: "$228 $114" or "~~$228~~ $114" - we want the second price
    const salePricePattern = html.match(/\$\d+(?:\.\d{2})?\s*\$(\d+(?:\.\d{2})?)/);
    if (salePricePattern) return `$${salePricePattern[1]}`;
    
    // Look for markdown strikethrough followed by price: ~~$228~~ $114
    const markdownSalePrice = markdown.match(/~~\$\d+(?:\.\d{2})?~~\s*\$(\d+(?:\.\d{2})?)/);
    if (markdownSalePrice) return `$${markdownSalePrice[1]}`;
    
    // Look for specific price container patterns in HTML
    // Everlane often uses data-testid or specific class patterns for current price
    const currentPriceMatch = html.match(/data-testid="current-price"[^>]*>\$(\d+(?:\.\d{2})?)/i) ||
                               html.match(/class="[^"]*sale[^"]*price[^"]*"[^>]*>\$(\d+(?:\.\d{2})?)/i) ||
                               html.match(/class="[^"]*current[^"]*price[^"]*"[^>]*>\$(\d+(?:\.\d{2})?)/i);
    if (currentPriceMatch) return `$${currentPriceMatch[1]}`;
    
    // Look for price after a crossed-out price in markdown (strikethrough)
    const priceAfterStrikethrough = markdown.match(/\$\d+\s+\$(\d+)/);
    if (priceAfterStrikethrough) return `$${priceAfterStrikethrough[1]}`;
    
    // Extract all prices from the product info section and pick the lowest (usually sale price)
    const allPrices = markdown.match(/\$(\d+(?:\.\d{2})?)/g);
    if (allPrices && allPrices.length > 0) {
      // Filter out shipping thresholds (usually $100, $125, $150, $200)
      const shippingThresholds = ['$100', '$125', '$150', '$200', '$125.00', '$100.00', '$150.00', '$200.00'];
      const productPrices = allPrices.filter(p => !shippingThresholds.includes(p));
      
      if (productPrices.length >= 2) {
        // If there are multiple prices, likely original and sale - return the lower one
        const priceValues = productPrices.map(p => parseFloat(p.replace('$', '')));
        const minPrice = Math.min(...priceValues);
        return `$${minPrice}`;
      } else if (productPrices.length === 1) {
        return productPrices[0];
      }
    }
    
    // Fallback to first price found
    const everlanePrice = html.match(/\$(\d+(?:\.\d{2})?)/i) ||
                          markdown.match(/\$(\d+(?:\.\d{2})?)/);
    if (everlanePrice) return `$${everlanePrice[1]}`;
  }

  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern) || html.match(pattern);
    if (match) return match[0];
  }

  return null;
}

function extractBrand(markdown: string, html: string, siteType: SiteType = 'generic'): string | null {
  // Site-specific brand extraction
  if (siteType === 'amazon') {
    // Amazon brand is often in "by Brand" or "Brand:" format
    const amazonBrand = html.match(/id="bylineInfo"[^>]*>.*?Visit the ([^<]+) Store/i) ||
                        html.match(/id="bylineInfo"[^>]*>.*?Brand:\s*([^<]+)</i) ||
                        markdown.match(/Visit the ([A-Z][a-zA-Z0-9\s&]+) Store/i) ||
                        markdown.match(/Brand:\s*([^\n]+)/i);
    if (amazonBrand) return amazonBrand[1].trim();
  }
  
  if (siteType === 'ajio') {
    // AJIO brand extraction
    const ajioBrand = html.match(/class="[^"]*brand-name[^"]*"[^>]*>([^<]+)</i) ||
                      markdown.match(/^\[([A-Z][a-zA-Z\s&]+)\]/m);
    if (ajioBrand) return ajioBrand[1].trim();
  }
  
  if (siteType === 'nykaa') {
    // Nykaa brand extraction
    const nykaaBrand = html.match(/class="[^"]*brand-name[^"]*"[^>]*>([^<]+)</i) ||
                       html.match(/class="[^"]*product-brand[^"]*"[^>]*>([^<]+)</i) ||
                       markdown.match(/Brand:\s*([^\n]+)/i);
    if (nykaaBrand) return nykaaBrand[1].trim();
  }

  // Flipkart-specific brand extraction
  if (siteType === 'flipkart') {
    // Flipkart often has brand in first link or bold text
    const flipkartBrand = markdown.match(/^\[([A-Z][a-zA-Z\s&]+)\]/m) ||
                          markdown.match(/^##?\s*\[?([A-Z][a-zA-Z\s&]+)\]?/m);
    if (flipkartBrand) return flipkartBrand[1].trim();
  }
  
  // Everlane brand is always "Everlane"
  if (siteType === 'everlane') {
    return 'Everlane';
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
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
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
      
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/^(\d)\s*★/) || trimmed.match(/★+/);
      if (ratingMatch) {
        if (ratingMatch[1]) {
          rating = parseInt(ratingMatch[1]);
        } else {
          rating = ratingMatch[0].length;
        }
      }
      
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
  } else if (siteType === 'amazon') {
    // Amazon-specific review extraction
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      // Skip non-review content
      if (
        trimmed.length < 40 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.includes('Add to Cart') ||
        trimmed.includes('Buy Now') ||
        trimmed.includes('Frequently bought') ||
        trimmed.includes('Customers who viewed') ||
        trimmed.includes('Sponsored') ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^₹/) ||
        trimmed.match(/^\d+%\s*off/i) ||
        trimmed.includes('Report') ||
        trimmed.includes('Helpful')
      ) {
        continue;
      }
      
      // Amazon rating patterns: "5.0 out of 5 stars" or "★★★★★"
      let rating: number | undefined;
      const amazonRatingMatch = trimmed.match(/(\d(?:\.\d)?)\s*out of\s*5\s*stars?/i) ||
                                 trimmed.match(/★+/) ||
                                 trimmed.match(/(\d)\s*star/i);
      if (amazonRatingMatch) {
        if (amazonRatingMatch[1]) {
          rating = Math.round(parseFloat(amazonRatingMatch[1]));
        } else if (amazonRatingMatch[0].includes('★')) {
          rating = amazonRatingMatch[0].length;
        }
      }
      
      const reviewIndicators = ['quality', 'product', 'value', 'price', 'good', 'bad', 'excellent', 'poor', 'worth', 'recommend', 'bought', 'purchase', 'delivery', 'size', 'fit', 'material', 'color'];
      const lowerText = trimmed.toLowerCase();
      const isLikelyReview = reviewIndicators.some(indicator => lowerText.includes(indicator)) || rating !== undefined;
      
      if (isLikelyReview && trimmed.length > 40) {
        let reviewText = trimmed
          .replace(/\d(?:\.\d)?\s*out of\s*5\s*stars?/gi, '')
          .replace(/★+/g, '')
          .replace(/Verified Purchase/gi, '')
          .replace(/Reviewed in India on .+/gi, '')
          .trim();
        
        if (reviewText.length > 30) {
          reviews.push({ text: reviewText, rating });
        }
      }
    }
  } else if (siteType === 'ajio') {
    // AJIO-specific review extraction
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      if (
        trimmed.length < 30 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.includes('ADD TO BAG') ||
        trimmed.includes('WISHLIST') ||
        trimmed.includes('Size Guide') ||
        trimmed.includes('Delivery') ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^₹/)
      ) {
        continue;
      }
      
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/(\d(?:\.\d)?)\s*\/\s*5/) ||
                          trimmed.match(/★+/) ||
                          trimmed.match(/^(\d)\s*$/m);
      if (ratingMatch) {
        if (ratingMatch[1]) {
          rating = Math.round(parseFloat(ratingMatch[1]));
        } else {
          rating = ratingMatch[0].length;
        }
      }
      
      const reviewIndicators = ['quality', 'product', 'fit', 'size', 'fabric', 'good', 'nice', 'excellent', 'comfortable', 'worth', 'recommend', 'bought', 'love', 'perfect'];
      const lowerText = trimmed.toLowerCase();
      const isLikelyReview = reviewIndicators.some(indicator => lowerText.includes(indicator)) || rating !== undefined;
      
      if (isLikelyReview && trimmed.length > 30) {
        let reviewText = trimmed
          .replace(/\d(?:\.\d)?\s*\/\s*5/g, '')
          .replace(/★+/g, '')
          .trim();
        
        if (reviewText.length > 20) {
          reviews.push({ text: reviewText, rating });
        }
      }
    }
  } else if (siteType === 'nykaa') {
    // Nykaa-specific review extraction
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      if (
        trimmed.length < 30 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.includes('ADD TO BAG') ||
        trimmed.includes('BUY NOW') ||
        trimmed.includes('Delivery') ||
        trimmed.includes('Offers') ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^₹/)
      ) {
        continue;
      }
      
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/(\d(?:\.\d)?)\s*\/\s*5/) ||
                          trimmed.match(/★+/) ||
                          trimmed.match(/^(\d)\s*stars?/i);
      if (ratingMatch) {
        if (ratingMatch[1]) {
          rating = Math.round(parseFloat(ratingMatch[1]));
        } else if (ratingMatch[0].includes('★')) {
          rating = ratingMatch[0].length;
        }
      }
      
      // Nykaa is beauty-focused, so different keywords
      const reviewIndicators = ['skin', 'product', 'texture', 'fragrance', 'smell', 'good', 'nice', 'excellent', 'moisturizing', 'hydrating', 'worth', 'recommend', 'love', 'amazing', 'quality', 'shade', 'color', 'lasts', 'coverage'];
      const lowerText = trimmed.toLowerCase();
      const isLikelyReview = reviewIndicators.some(indicator => lowerText.includes(indicator)) || rating !== undefined;
      
      if (isLikelyReview && trimmed.length > 30) {
        let reviewText = trimmed
          .replace(/\d(?:\.\d)?\s*\/\s*5/g, '')
          .replace(/★+/g, '')
          .replace(/Verified Purchase/gi, '')
          .trim();
        
        if (reviewText.length > 20) {
          reviews.push({ text: reviewText, rating });
        }
      }
    }
  } else if (siteType === 'everlane') {
    // Everlane-specific review extraction
    // Reviews are in a dedicated section, often with star ratings
    const reviewBlocks = markdown.split(/\n{2,}/);
    
    for (const block of reviewBlocks) {
      const trimmed = block.trim();
      
      // Skip navigation, headers, buttons, and short content
      if (
        trimmed.length < 40 ||
        trimmed.startsWith('|') ||
        trimmed.startsWith('[') ||
        trimmed.includes('ADD TO BAG') ||
        trimmed.includes('Add to Bag') ||
        trimmed.includes('NOTIFY ME') ||
        trimmed.includes('Size Guide') ||
        trimmed.includes('Free Shipping') ||
        trimmed.includes('Easy Returns') ||
        trimmed.includes('Sustainability') ||
        trimmed.includes('Materials') ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^\$/)
      ) {
        continue;
      }
      
      // Everlane rating patterns: "5 out of 5 stars" or star characters
      let rating: number | undefined;
      const ratingMatch = trimmed.match(/(\d)\s*out of\s*5\s*stars?/i) ||
                          trimmed.match(/★+/) ||
                          trimmed.match(/(\d)\s*stars?/i) ||
                          trimmed.match(/Rating:\s*(\d)/i);
      if (ratingMatch) {
        if (ratingMatch[1]) {
          rating = parseInt(ratingMatch[1]);
        } else if (ratingMatch[0].includes('★')) {
          rating = ratingMatch[0].length;
        }
      }
      
      // Everlane fashion keywords
      const reviewIndicators = ['quality', 'fit', 'size', 'fabric', 'material', 'comfortable', 'soft', 'love', 'perfect', 'excellent', 'great', 'recommend', 'bought', 'wear', 'wearing', 'runs', 'true to size', 'sized up', 'sized down', 'flattering', 'versatile'];
      const lowerText = trimmed.toLowerCase();
      const isLikelyReview = reviewIndicators.some(indicator => lowerText.includes(indicator)) || rating !== undefined;
      
      if (isLikelyReview && trimmed.length > 40) {
        let reviewText = trimmed
          .replace(/\d\s*out of\s*5\s*stars?/gi, '')
          .replace(/★+/g, '')
          .replace(/Verified Buyer/gi, '')
          .replace(/Verified Purchase/gi, '')
          .trim();
        
        if (reviewText.length > 30) {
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
  
  // Site-specific spec extraction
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
  } else if (siteType === 'amazon') {
    // Amazon has "Product details" and "Technical Details" sections
    const productDetailsSection = markdown.match(/(?:Product details|Technical Details|Product information)([\s\S]*?)(?=##|Customer reviews|$)/i);
    if (productDetailsSection) {
      const specLines = productDetailsSection[1].split('\n');
      for (const line of specLines) {
        const kvMatch = line.match(/^\s*([^:|\n]+)[:|]\s*(.+)$/);
        if (kvMatch && kvMatch[1].trim().length < 50 && kvMatch[2].trim().length < 200) {
          const key = kvMatch[1].trim().replace(/\*+/g, '');
          const value = kvMatch[2].trim().replace(/\*+/g, '');
          if (key && value && !key.includes('Customer') && !key.includes('Best Sellers')) {
            specs[key] = value;
          }
        }
      }
    }
    
    // Also look for table-style specs
    const tableSpecs = markdown.match(/\|([^|]+)\|([^|]+)\|/g);
    if (tableSpecs) {
      for (const row of tableSpecs) {
        const match = row.match(/\|([^|]+)\|([^|]+)\|/);
        if (match && match[1].trim().length < 50) {
          specs[match[1].trim()] = match[2].trim();
        }
      }
    }
  } else if (siteType === 'ajio') {
    // AJIO has "Product Details" section
    const specSection = markdown.match(/(?:Product Details|Specifications|About This Product)([\s\S]*?)(?=##|Reviews|$)/i);
    if (specSection) {
      const specLines = specSection[1].split('\n');
      for (const line of specLines) {
        const kvMatch = line.match(/^\s*([^:|\n]+)[:|]\s*(.+)$/);
        if (kvMatch && kvMatch[1].trim().length < 50) {
          specs[kvMatch[1].trim()] = kvMatch[2].trim();
        }
      }
    }
    
    // Look for specific AJIO patterns like "Fabric: Cotton"
    const fabricMatch = markdown.match(/Fabric[:\s]+([^\n]+)/i);
    if (fabricMatch) specs['Fabric'] = fabricMatch[1].trim();
    
    const fitMatch = markdown.match(/Fit[:\s]+([^\n]+)/i);
    if (fitMatch) specs['Fit'] = fitMatch[1].trim();
    
    const patternMatch = markdown.match(/Pattern[:\s]+([^\n]+)/i);
    if (patternMatch) specs['Pattern'] = patternMatch[1].trim();
  } else if (siteType === 'nykaa') {
    // Nykaa has "Product Details" and "Ingredients" sections
    const specSection = markdown.match(/(?:Product Details|Description|About the Product)([\s\S]*?)(?=##|Reviews|How to use|$)/i);
    if (specSection) {
      const specLines = specSection[1].split('\n');
      for (const line of specLines) {
        const kvMatch = line.match(/^\s*([^:|\n]+)[:|]\s*(.+)$/);
        if (kvMatch && kvMatch[1].trim().length < 50) {
          specs[kvMatch[1].trim()] = kvMatch[2].trim();
        }
      }
    }
    
    // Look for specific Nykaa patterns
    const ingredientsMatch = markdown.match(/(?:Key Ingredients|Ingredients)[:\s]*([\s\S]*?)(?=\n\n|##|$)/i);
    if (ingredientsMatch) specs['Ingredients'] = ingredientsMatch[1].trim().substring(0, 500);
    
    const skinTypeMatch = markdown.match(/Skin Type[:\s]+([^\n]+)/i);
    if (skinTypeMatch) specs['Skin Type'] = skinTypeMatch[1].trim();
    
    const concernsMatch = markdown.match(/(?:Concerns|Suitable For)[:\s]+([^\n]+)/i);
    if (concernsMatch) specs['Suitable For'] = concernsMatch[1].trim();
  }
  
  // Generic spec extraction as fallback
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

// Amazon-specific extraction functions

function extractAmazonBullets(markdown: string, html: string): string[] {
  const bullets: string[] = [];
  
  // Try HTML extraction first - look for feature bullets
  const featureBulletsMatch = html.match(/<div[^>]*id="feature-bullets"[^>]*>([\s\S]*?)<\/div>/i);
  if (featureBulletsMatch) {
    const listItems = featureBulletsMatch[1].match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
    if (listItems) {
      for (const li of listItems) {
        const text = li.replace(/<[^>]+>/g, '').trim();
        if (text && text.length > 10 && !text.includes('Show more')) {
          bullets.push(text);
        }
      }
    }
  }
  
  // Fallback: look for bullet patterns in markdown
  if (bullets.length === 0) {
    // Amazon "About this item" section
    const aboutMatch = markdown.match(/About this item([\s\S]*?)(?=##|Product details|Technical Details|$)/i);
    if (aboutMatch) {
      const bulletLines = aboutMatch[1].split('\n');
      for (const line of bulletLines) {
        const cleanLine = line.replace(/^[-*•]\s*/, '').trim();
        if (cleanLine.length > 15 && !cleanLine.startsWith('[') && !cleanLine.startsWith('#')) {
          bullets.push(cleanLine);
        }
      }
    }
  }
  
  // Limit to first 10 bullets
  return bullets.slice(0, 10);
}

function extractAmazonImages(html: string): string[] {
  const images: string[] = [];
  const seen = new Set<string>();
  
  // Look for high-res images in altImages or image gallery
  const imgMatches = html.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi) || [];
  
  for (const imgTag of imgMatches) {
    const srcMatch = imgTag.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      let url = srcMatch[1];
      
      // Skip tiny images, icons, and sprites
      if (url.includes('sprite') || url.includes('icon') || url.includes('grey-pixel')) {
        continue;
      }
      
      // Convert Amazon image URLs to higher resolution
      // Amazon uses _SX, _SY, _UX, _UY for sizing
      url = url.replace(/_S[XY]\d+_/g, '_SL1500_')
               .replace(/_U[XY]\d+_/g, '_SL1500_')
               .replace(/_AC_[A-Z]+\d+_/g, '_AC_SL1500_');
      
      // Only include product images (usually from m.media-amazon.com)
      if ((url.includes('media-amazon.com') || url.includes('ssl-images-amazon.com')) && !seen.has(url)) {
        seen.add(url);
        images.push(url);
      }
    }
  }
  
  // Limit to first 8 images
  return images.slice(0, 8);
}

function extractAmazonSizeInfo(markdown: string, html: string): string | null {
  // Look for size selection dropdown/variation
  const sizeVariationMatch = html.match(/id="variation_size_name"[^>]*>([\s\S]*?)<\/div>/i) ||
                              html.match(/id="native_dropdown_selected_size_name"[^>]*>([^<]+)</i);
  if (sizeVariationMatch) {
    const text = sizeVariationMatch[1].replace(/<[^>]+>/g, '').trim();
    if (text && text.length > 0 && text.length < 100) {
      return text;
    }
  }
  
  // Look for size in markdown
  const sizeMatch = markdown.match(/Size[:\s]+([^\n]+)/i) ||
                    markdown.match(/Selected Size[:\s]+([^\n]+)/i);
  if (sizeMatch) {
    return sizeMatch[1].trim();
  }
  
  // Look for size chart reference
  const sizeChartMatch = markdown.match(/Size Chart/i);
  if (sizeChartMatch) {
    return 'Size chart available';
  }
  
  return null;
}

function extractAmazonReviewCount(markdown: string, html: string): string | null {
  // Look for review count in HTML
  const reviewCountMatch = html.match(/id="acrCustomerReviewText"[^>]*>([^<]+)</i) ||
                            html.match(/>(\d[\d,]*)\s*(?:global\s+)?ratings?</i) ||
                            html.match(/>(\d[\d,]*)\s*customer\s+reviews?</i);
  if (reviewCountMatch) {
    return reviewCountMatch[1].trim();
  }
  
  // Look in markdown
  const mdMatch = markdown.match(/(\d[\d,]*)\s*(?:global\s+)?ratings?/i) ||
                  markdown.match(/(\d[\d,]*)\s*customer\s+reviews?/i);
  if (mdMatch) {
    return mdMatch[1];
  }
  
  return null;
}

function extractAmazonRating(markdown: string, html: string): string | null {
  // Look for overall rating in HTML - usually in a-icon-alt
  const ratingMatch = html.match(/class="[^"]*a-icon-alt[^"]*"[^>]*>([^<]+)</i) ||
                      html.match(/(\d(?:\.\d)?)\s*out of\s*5\s*stars?/i);
  if (ratingMatch) {
    const text = ratingMatch[1].trim();
    // Extract just the number
    const numMatch = text.match(/(\d(?:\.\d)?)/);
    if (numMatch) {
      return numMatch[1];
    }
    return text;
  }
  
  // Look in markdown
  const mdMatch = markdown.match(/(\d(?:\.\d)?)\s*out of\s*5/i);
  if (mdMatch) {
    return mdMatch[1];
  }
  
  return null;
}
