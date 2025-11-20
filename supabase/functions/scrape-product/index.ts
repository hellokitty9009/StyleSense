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
    let allReviewsData: any[] = [];

    if (isMyntra && myntraProductId) {
      // For Myntra, scrape both main product page and all reviews pages
      const reviewsUrl = `https://www.myntra.com/reviews/${myntraProductId}`;
      console.log('Scraping Myntra product + reviews:', productUrl, reviewsUrl);

      // First, scrape main product page and first reviews page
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

      // Handle reviews page response (attempt pagination)
      if (reviewsResponse.status === 'fulfilled' && reviewsResponse.value.ok) {
        const firstReviewsPage = await reviewsResponse.value.json();
        allReviewsData.push(firstReviewsPage);
      console.log('First reviews page scraped successfully');

      // Try to scrape additional pages (Myntra typically has paginated reviews)
      // Limit to 4 pages max to avoid timeout (each page takes ~5-7 seconds)
      const maxPages = 4;
      const startTime = Date.now();
      const maxTimeMs = 45000; // 45 seconds max for pagination
      
      for (let page = 2; page <= maxPages; page++) {
        // Check if we're approaching timeout
        if (Date.now() - startTime > maxTimeMs) {
          console.log(`Stopping pagination at page ${page} due to time limit`);
          break;
        }
          const pageUrl = `${reviewsUrl}?page=${page}`;
          console.log(`Attempting to scrape reviews page ${page}:`, pageUrl);
          
          try {
            const pageResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                url: pageUrl,
                formats: ['markdown', 'html'],
                onlyMainContent: true,
                waitFor: 2000,
              }),
            });

            if (pageResponse.ok) {
              const pageData = await pageResponse.json();
              const pageMarkdown = pageData.data?.markdown || '';
              
              // Check if this page has new reviews (not just repeated content)
              const pageReviews = extractReviews(pageMarkdown, pageData.data?.html || '', true);
              if (pageReviews.length > 0) {
                allReviewsData.push(pageData);
                console.log(`Page ${page}: Found ${pageReviews.length} reviews`);
              } else {
                console.log(`Page ${page}: No more reviews found, stopping pagination`);
                break;
              }
            } else {
              console.log(`Page ${page}: Failed to fetch, stopping pagination`);
              break;
            }
          } catch (error) {
            console.error(`Error scraping page ${page}:`, error);
            break;
          }
        }
        
        console.log(`Total reviews pages scraped: ${allReviewsData.length}`);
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

    // Extract reviews from all reviews pages
    let allReviews: Array<{text: string, rating?: number, images?: string[]}> = [];
    
    if (allReviewsData.length > 0) {
      // Merge reviews from all pages
      for (const pageData of allReviewsData) {
        const pageMarkdown = pageData.data?.markdown || '';
        const pageHtml = pageData.data?.html || '';
        const pageReviews = extractReviews(pageMarkdown, pageHtml, true);
        allReviews = allReviews.concat(pageReviews);
      }
      
      // Remove duplicates based on review text
      const uniqueReviews = Array.from(
        new Map(allReviews.map(r => [r.text, r])).values()
      );
      allReviews = uniqueReviews;
      
      console.log(`Total unique reviews extracted: ${allReviews.length} from ${allReviewsData.length} pages`);
      console.log('Reviews extraction summary:', {
        source: 'reviews pages',
        totalReviews: allReviews.length,
        reviewsWithRatings: allReviews.filter(r => r.rating).length,
        averageReviewLength: allReviews.length > 0 
          ? Math.round(allReviews.reduce((sum, r) => sum + r.text.length, 0) / allReviews.length)
          : 0
      });
    } else {
      // Fallback to extracting from main page
      allReviews = extractReviews(markdown, html, isMyntra);
    }

    // Extract structured product data
    const productImages = extractProductImages(html, metadata);
    const ratingInfo = extractRatingInfo(markdown, html);
    const sizeChart = extractSizeChart(markdown, html);
    const productDetails = extractProductDetails(markdown, html);
    const sizeAndFit = extractSizeAndFit(markdown, html);
    const materialAndCare = extractMaterialAndCare(markdown, html);

    // Structure product data in the requested format
    const productData = {
      url: productUrl,
      brand: extractBrand(markdown, html),
      productTitle: metadata.title || extractProductName(markdown, html),
      productImages,
      rating: {
        average: ratingInfo.average,
        count: ratingInfo.count,
        display: `${ratingInfo.average} (${ratingInfo.count} reviews)`
      },
      price: extractPrice(markdown, html),
      sizeChart,
      productDetailsSummary: productDetails.summary,
      sizeAndFit,
      materialAndCare,
      specifications: productDetails.specifications,
      detailedReviews: allReviews,
      rawContent: {
        mainPage: {
          markdown,
          html: html.substring(0, 50000),
          scrapedAt: new Date().toISOString()
        },
        reviewsPages: allReviewsData.map((pageData, index) => ({
          page: index + 1,
          markdown: pageData.data?.markdown || '',
          html: pageData.data?.html?.substring(0, 50000) || '',
          scrapedAt: new Date().toISOString()
        }))
      },
      scrapingMetadata: {
        isMyntra,
        productId: myntraProductId,
        reviewsPagesScraped: allReviewsData.length,
        totalReviewsExtracted: allReviews.length,
        mainPageUrl: productUrl,
        reviewsBaseUrl: allReviewsData.length > 0 ? `https://www.myntra.com/reviews/${myntraProductId}` : null
      }
    };

    console.log('Product data extracted:', {
      brand: productData.brand,
      productTitle: productData.productTitle,
      price: productData.price,
      rating: productData.rating.display,
      imageCount: productData.productImages.length,
      reviewCount: productData.detailedReviews.length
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

function extractReviews(markdown: string, html: string, isMyntra = false): Array<{text: string, rating?: number, images?: string[]}> {
  const reviews: Array<{text: string, rating?: number, images?: string[]}> = [];
  
  if (isMyntra) {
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
        trimmed.includes('Page ') ||
        trimmed.match(/^\d+\s+\d+$/) ||
        trimmed.match(/^https?:/) ||
        trimmed.match(/^#+\s/) ||
        trimmed.match(/^\*\*\d+\*\*$/)
      ) {
        continue;
      }
      
      // Extract rating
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
      
      // Extract review images from the block
      const imageUrls: string[] = [];
      const imgMatches = block.matchAll(/!\[.*?\]\((https?:\/\/[^\)]+)\)/g);
      for (const match of imgMatches) {
        imageUrls.push(match[1]);
      }
      
      // Clean review text
      let reviewText = trimmed
        .replace(/\s*\d\s*$/, '')
        .replace(/★+/g, '')
        .replace(/!\[.*?\]\(https?:\/\/[^\)]+\)/g, '') // Remove image markdown
        .trim();
      
      // Remove author/date line
      const lines = reviewText.split('\n').filter(l => l.trim());
      if (lines.length > 1 && lines[lines.length - 1].length < 50) {
        lines.pop();
        reviewText = lines.join(' ').trim();
      }
      
      // Final validation
      if (reviewText.length > 50 && !reviewText.match(/^[\d\s\*\[\]]+$/)) {
        reviews.push({ 
          text: reviewText,
          rating,
          images: imageUrls.length > 0 ? imageUrls : undefined
        });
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

function extractProductImages(html: string, metadata: any): string[] {
  const images: string[] = [];
  
  // Add OG image first
  if (metadata.ogImage) images.push(metadata.ogImage);
  if (metadata.image && metadata.image !== metadata.ogImage) images.push(metadata.image);
  
  // Extract all product images from HTML (look for common patterns)
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const src = match[1];
    // Filter for product images (usually contain 'product' or have specific dimensions)
    if (src.includes('product') || src.includes('image') || src.includes('assets.myntra.com')) {
      if (!images.includes(src)) {
        images.push(src);
      }
    }
  }
  
  return images.slice(0, 10); // Limit to first 10 images
}

function extractRatingInfo(markdown: string, html: string): { average: string, count: number } {
  // Look for rating patterns like "4.5 (1234 ratings)"
  const ratingPattern = /(\d+\.?\d*)\s*(?:★|\((\d+)\s*(?:rating|review)s?\))/i;
  const match = markdown.match(ratingPattern) || html.match(ratingPattern);
  
  if (match) {
    return {
      average: match[1] || '0',
      count: parseInt(match[2] || '0')
    };
  }
  
  return { average: '0', count: 0 };
}

function extractSizeChart(markdown: string, html: string): string | null {
  // Look for size chart tables or size guide sections
  const sizeChartMatch = markdown.match(/##?\s*Size\s*(?:Chart|Guide)([\s\S]*?)(?=##|$)/i);
  if (sizeChartMatch) {
    return sizeChartMatch[1].trim();
  }
  
  // Look for table with size information
  const tableMatch = markdown.match(/\|[^\n]*(?:Size|Chest|Waist)[^\n]*\|[\s\S]*?\n\n/i);
  if (tableMatch) {
    return tableMatch[0].trim();
  }
  
  return null;
}

function extractProductDetails(markdown: string, html: string): { summary: string, specifications: Record<string, string> } {
  // Extract product details summary
  let summary = '';
  const detailsMatch = markdown.match(/##?\s*(?:Product\s*)?Details?([\s\S]*?)(?=##|$)/i);
  if (detailsMatch) {
    const detailsText = detailsMatch[1].trim();
    summary = detailsText.split('\n\n')[0] || detailsText.substring(0, 500);
  }
  
  // Extract specifications
  const specs: Record<string, string> = {};
  const specPatterns = [
    /(?:^|\n)\*?\*?([^:\n]+):\s*([^\n]+)/g,
    /\|([^|]+)\|([^|]+)\|/g,
  ];

  for (const pattern of specPatterns) {
    let match;
    while ((match = pattern.exec(markdown)) !== null) {
      const key = match[1]?.trim();
      const value = match[2]?.trim();
      if (key && value && key.length < 50 && !key.includes('---')) {
        specs[key] = value;
      }
    }
  }
  
  return { summary, specifications: specs };
}

function extractSizeAndFit(markdown: string, html: string): string | null {
  const sizeAndFitMatch = markdown.match(/##?\s*Size\s*(?:and|&)\s*Fit([\s\S]*?)(?=##|$)/i);
  if (sizeAndFitMatch) {
    return sizeAndFitMatch[1].trim();
  }
  return null;
}

function extractMaterialAndCare(markdown: string, html: string): string | null {
  const materialMatch = markdown.match(/##?\s*Material\s*(?:and|&)\s*Care([\s\S]*?)(?=##|$)/i);
  if (materialMatch) {
    return materialMatch[1].trim();
  }
  return null;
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
