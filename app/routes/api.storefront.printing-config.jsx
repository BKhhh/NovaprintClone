// app/routes/api.storefront.printing-config.jsx
import { json } from "@remix-run/node";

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


export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const shopDomain = url.searchParams.get('shop') || 
                      request.headers.get('x-shopify-shop-domain');
    
    if (!shopDomain) {
      return json({ error: 'Shop domain required' }, { status: 400 });
    }

    // Clean shop domain (remove .myshopify.com if present)
    const cleanShopDomain = shopDomain.replace('.myshopify.com', '');

    // Get the storefront access token
    const storefrontAccessToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
    
    if (!storefrontAccessToken) {
      console.error('SHOPIFY_STOREFRONT_ACCESS_TOKEN not found in environment');
      return json({ 
        error: 'Storefront access token not configured',
        parameters: { basePrice: 10.0, infillRate: 0.05, wallRate: 2.50, timeRate: 5.0 },
        filaments: [],
        source: 'no_token_fallback'
      });
    }

    console.log('Fetching data for shop:', cleanShopDomain);

    // Use Storefront API to get metafields
    const storefrontQuery = `
      query getShopMetafields {
        shop {
          metafields(identifiers: [
            {namespace: "printing_app", key: "parameters"},
            {namespace: "printing_app", key: "filaments"}
          ]) {
            namespace
            key
            value
          }
        }
      }
    `;

    const storefrontResponse = await fetch(`https://${cleanShopDomain}.myshopify.com/api/2024-10/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': storefrontAccessToken,
      },
      body: JSON.stringify({
        query: storefrontQuery,
      }),
    });

    const storefrontData = await storefrontResponse.json();
    console.log('Storefront API response:', storefrontData);

    if (storefrontData.errors) {
      console.error('Storefront API errors:', storefrontData.errors);
      
      // Return defaults if there are errors
      return json({
        parameters: { basePrice: 10.0, infillRate: 0.05, wallRate: 2.50, timeRate: 5.0 },
        filaments: [],
        source: 'api_error_fallback',
        error: storefrontData.errors
      });
    }

    // Parse the metafields
    const metafields = storefrontData.data.shop.metafields;
    let parameters = null;
    let filaments = null;

    console.log('Found metafields:', metafields);

    metafields.forEach(metafield => {
      if (metafield.key === 'parameters' && metafield.value) {
        try {
          parameters = JSON.parse(metafield.value);
          console.log('Parsed parameters:', parameters);
        } catch (e) {
          console.error('Error parsing parameters:', e);
        }
      } else if (metafield.key === 'filaments' && metafield.value) {
        try {
          filaments = JSON.parse(metafield.value);
          console.log('Parsed filaments:', filaments);
        } catch (e) {
          console.error('Error parsing filaments:', e);
        }
      }
    });

    // Return default values if not found
    if (!parameters) {
      console.log('No parameters found, using defaults');
      parameters = { basePrice: 10.0, infillRate: 0.05, wallRate: 2.50, timeRate: 5.0 };
    }

    if (!filaments || !Array.isArray(filaments)) {
      console.log('No filaments found, using empty array');
      filaments = [];
    }

    const response = {
      parameters,
      filaments: filaments.filter(f => f.status === 'active'),
      source: 'storefront_api',
      metafieldsFound: metafields.length
    };

    console.log('Returning response:', response);
    return json(response);

  } catch (error) {
    console.error('Error fetching printing config:', error);
    
    // Return defaults on any error
    return json({
      parameters: { basePrice: 10.0, infillRate: 0.05, wallRate: 2.50, timeRate: 5.0 },
      filaments: [],
      source: 'catch_fallback',
      error: error.message
    });
  }
}