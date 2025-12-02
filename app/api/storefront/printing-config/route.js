// app/api/storefront/printing-config/route.js
import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    // Get the shop domain from the request URL or headers
    const url = new URL(request.url);
    const shopDomain = url.searchParams.get('shop') || 
                      request.headers.get('x-shopify-shop-domain');
    
    if (!shopDomain) {
      return NextResponse.json({ error: 'Shop domain required' }, { status: 400 });
    }

    // Clean shop domain (remove .myshopify.com if present)
    const cleanShopDomain = shopDomain.replace('.myshopify.com', '');

    // Get the storefront access token
    const storefrontAccessToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
    
    if (!storefrontAccessToken) {
      return NextResponse.json({ error: 'Storefront access token not configured' }, { status: 500 });
    }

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

    if (storefrontData.errors) {
      console.error('Storefront API errors:', storefrontData.errors);
      
      // Return defaults if there are errors
      return NextResponse.json({
        parameters: {
          basePrice: 10.0,
          infillRate: 0.05,
          wallRate: 2.50,
          timeRate: 5.0
        },
        filaments: [],
        source: 'error_fallback',
        error: storefrontData.errors
      });
    }

    // Parse the metafields
    const metafields = storefrontData.data.shop.metafields;
    let parameters = null;
    let filaments = null;

    metafields.forEach(metafield => {
      if (metafield.key === 'parameters' && metafield.value) {
        try {
          parameters = JSON.parse(metafield.value);
        } catch (e) {
          console.error('Error parsing parameters:', e);
        }
      } else if (metafield.key === 'filaments' && metafield.value) {
        try {
          filaments = JSON.parse(metafield.value);
        } catch (e) {
          console.error('Error parsing filaments:', e);
        }
      }
    });

    // Return default values if not found
    if (!parameters) {
      parameters = {
        basePrice: 10.0,
        infillRate: 0.05,
        wallRate: 2.50,
        timeRate: 5.0
      };
    }

    if (!filaments || !Array.isArray(filaments)) {
      filaments = [];
    }

    return NextResponse.json({
      parameters,
      filaments: filaments.filter(f => f.status === 'active'),
      source: 'storefront_api',
      metafieldsFound: metafields.length
    });

  } catch (error) {
    console.error('Error fetching printing config:', error);
    
    // Return defaults on any error
    return NextResponse.json({
      parameters: {
        basePrice: 10.0,
        infillRate: 0.05,
        wallRate: 2.50,
        timeRate: 5.0
      },
      filaments: [],
      source: 'catch_fallback',
      error: error.message
    });
  }
}