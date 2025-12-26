/// <reference types="chrome" />
// Content script - runs on supported e-commerce sites

const SUPPORTED_SITES = {
  'myntra.com': {
    productPagePattern: /\/[^/]+\/[^/]+\/buy$/,
    getProductUrl: () => window.location.href,
  },
  'amazon.in': {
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
  return site.config.productPagePattern.test(window.location.pathname);
};

const createFloatingButton = () => {
  // Check if button already exists
  if (document.getElementById('stylesense-analyze-btn')) return;

  const button = document.createElement('button');
  button.id = 'stylesense-analyze-btn';
  button.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
      <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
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
      
      // Show loading state
      button.innerHTML = `<span>Opening...</span>`;
      button.style.opacity = '0.7';
      button.style.pointerEvents = 'none';
      
      // Send message to background script to open side panel
      chrome.runtime.sendMessage({
        type: 'ANALYZE_PRODUCT',
        url: productUrl,
      }, () => {
        // Reset button after a short delay
        setTimeout(() => {
          button.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
              <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
            </svg>
            <span>Analyze Fit</span>
          `;
          button.style.opacity = '1';
          button.style.pointerEvents = 'auto';
        }, 1500);
      });
    }
  });

  document.body.appendChild(button);
};

const removeFloatingButton = () => {
  const button = document.getElementById('stylesense-analyze-btn');
  if (button) {
    button.remove();
  }
};

// Initial check
if (isProductPage()) {
  createFloatingButton();
}

// Watch for URL changes (SPA navigation)
let lastUrl = window.location.href;
const observer = new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    if (isProductPage()) {
      createFloatingButton();
    } else {
      removeFloatingButton();
    }
  }
});

observer.observe(document.body, { childList: true, subtree: true });

// Listen for messages from popup/background
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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
