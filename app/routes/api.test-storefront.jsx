import { json } from "@remix-run/node";

export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const shopDomain = url.searchParams.get('shop') || 'test-store-novaprint';
    
    console.log('Testing with shop domain:', shopDomain);
    
    const storefrontAccessToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
    
    const debugInfo = {
      shopDomain: shopDomain,
      hasToken: !!storefrontAccessToken,
      tokenPrefix: storefrontAccessToken ? storefrontAccessToken.substring(0, 10) + '...' : 'none',
      requestUrl: `https://${shopDomain}.myshopify.com/api/2024-10/graphql.json`
    };
    
    console.log('Debug info:', debugInfo);
    
    if (!storefrontAccessToken) {
      return json({ 
        error: 'No storefront access token',
        debugInfo 
      });
    }

    // Test basic shop query first
    const testQuery = `
      query {
        shop {
          name
          primaryDomain {
            host
          }
        }
      }
    `;

    const response = await fetch(`https://${shopDomain}.myshopify.com/api/2024-10/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': storefrontAccessToken,
      },
      body: JSON.stringify({
        query: testQuery,
      }),
    });

    const data = await response.json();
    
    console.log('API Response:', data);

    return json({
      success: true,
      debugInfo,
      apiResponse: data,
      responseStatus: response.status
    });

  } catch (error) {
    console.error('Test error:', error);
    return json({ 
      error: 'Test failed', 
      details: error.message 
    });
  }
}

export async function action({ request }) {
  const { query, variables } = await request.json();
  
  const response = await fetch(`https://${process.env.SHOPIFY_SHOP_DOMAIN}/api/2024-10/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN
    },
    body: JSON.stringify({ query, variables })
  });
  
  return response.json();
}
