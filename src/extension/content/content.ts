/// <reference types="chrome" />
// Content script - runs on supported e-commerce sites

const SUPPORTED_SITES = {
  'myntra.com': {
    // Match URLs with product ID (digits) in the path, with or without /buy
    productPagePattern: /\/\d+(?:\/buy)?(?:\?|$)/,
    getProductUrl: () => window.location.href,
  },
  'amazon.in': {
    productPagePattern: /\/dp\/|\/gp\/product\//,
    getProductUrl: () => window.location.href,
  },
  'amazon.com': {
    productPagePattern: /\/dp\/|\/gp\/product\//,
    getProductUrl: () => window.location.href,
  },
  'flipkart.com': {
    productPagePattern: /\/p\//,
    getProductUrl: () => window.location.href,
  },
  'ajio.com': {
    productPagePattern: /\/p\//,
    getProductUrl: () => window.location.href,
  },
  'nykaa.com': {
    productPagePattern: /\/p\//,
    getProductUrl: () => window.location.href,
  },
  'everlane.com': {
    // Match URLs like everlane.com/products/product-name
    productPagePattern: /\/products\/[a-zA-Z0-9-]+/,
    getProductUrl: () => window.location.href,
  },
};

const getCurrentSite = () => {
  const hostname = window.location.hostname;
  for (const [domain, config] of Object.entries(SUPPORTED_SITES)) {
    if (hostname.includes(domain)) {
      return { domain, config };
    }
  }
  return null;
};

const isProductPage = () => {
  const site = getCurrentSite();
  if (!site) return false;
  
  // Test against full URL for query param support
  const fullUrl = window.location.pathname + window.location.search;
  const isProduct = site.config.productPagePattern.test(fullUrl);
  
  console.log('[StyleSense] Page check:', {
    hostname: window.location.hostname,
    pathname: window.location.pathname,
    isProduct
  });
  
  return isProduct;
};

const createFloatingButton = () => {
  // Check if button already exists
  if (document.getElementById('stylesense-analyze-btn')) return;

  console.log('[StyleSense] Creating floating button');

  const button = document.createElement('button');
  button.id = 'stylesense-analyze-btn';
  button.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M12 2L22 9L12 22L2 9L12 2Z" fill="currentColor" opacity="0.9"/>
      <path d="M12 2L12 22M2 9L22 9" stroke="currentColor" stroke-width="0.5" opacity="0.3"/>
      <circle cx="12" cy="7" r="2" fill="#3b82f6"/>
    </svg>
    <span>Analyze Fit</span>
  `;

  // Styles
  button.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 999999;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    background: linear-gradient(135deg, #8b5cf6, #6366f1);
    color: white;
    border: none;
    border-radius: 50px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(139, 92, 246, 0.4);
    transition: transform 0.2s, box-shadow 0.2s;
  `;

  button.addEventListener('mouseenter', () => {
    button.style.transform = 'scale(1.05)';
    button.style.boxShadow = '0 6px 25px rgba(139, 92, 246, 0.5)';
  });

  button.addEventListener('mouseleave', () => {
    button.style.transform = 'scale(1)';
    button.style.boxShadow = '0 4px 20px rgba(139, 92, 246, 0.4)';
  });

  button.addEventListener('click', () => {
    const site = getCurrentSite();
    if (site) {
      const productUrl = site.config.getProductUrl();
      console.log('[StyleSense] Analyze button clicked, URL:', productUrl);
      
      // Show loading state
      button.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-spin">
          <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
        </svg>
        <span>Opening...</span>
      `;
      button.style.opacity = '0.7';
      button.style.pointerEvents = 'none';
      
      // Send message to background script to open side panel
      chrome.runtime.sendMessage({
        type: 'ANALYZE_PRODUCT',
        url: productUrl,
      }, (response) => {
        // Check for errors
        if (chrome.runtime.lastError) {
          console.error('[StyleSense] Message error:', chrome.runtime.lastError.message);
          resetButton();
          return;
        }
        
        console.log('[StyleSense] Message response:', response);
        
        if (!response?.success) {
          console.error('[StyleSense] Failed to open side panel:', response?.error);
        }
        
        // Reset button after a short delay
        setTimeout(resetButton, 1500);
      });
    }
  });

  const resetButton = () => {
    button.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M12 2L22 9L12 22L2 9L12 2Z" fill="currentColor" opacity="0.9"/>
        <path d="M12 2L12 22M2 9L22 9" stroke="currentColor" stroke-width="0.5" opacity="0.3"/>
        <circle cx="12" cy="7" r="2" fill="#3b82f6"/>
      </svg>
      <span>Analyze Fit</span>
    `;
    button.style.opacity = '1';
    button.style.pointerEvents = 'auto';
  };

  document.body.appendChild(button);
};

const removeFloatingButton = () => {
  const button = document.getElementById('stylesense-analyze-btn');
  if (button) {
    button.remove();
  }
};

// Initial check with delay to ensure page is loaded
const initializeButton = () => {
  if (isProductPage()) {
    createFloatingButton();
  }
};

// Run after a short delay to ensure DOM is ready
if (document.readyState === 'complete') {
  initializeButton();
} else {
  window.addEventListener('load', initializeButton);
}

// Also try immediately in case page is already loaded
setTimeout(initializeButton, 1000);

// Watch for URL changes (SPA navigation)
let lastUrl = window.location.href;
const observer = new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    console.log('[StyleSense] URL changed:', lastUrl);
    
    // Delay check to allow page content to update
    setTimeout(() => {
      if (isProductPage()) {
        createFloatingButton();
      } else {
        removeFloatingButton();
      }
    }, 500);
  }
});

observer.observe(document.body, { childList: true, subtree: true });

// Listen for messages from popup/background
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  console.log('[StyleSense Content] Received message:', message.type);
  
  if (message.type === 'GET_PRODUCT_URL') {
    const site = getCurrentSite();
    if (site && isProductPage()) {
      sendResponse({ url: site.config.getProductUrl() });
    } else {
      sendResponse({ url: null });
    }
  }
  return true;
});

console.log('[StyleSense] Content script loaded on:', window.location.hostname);
