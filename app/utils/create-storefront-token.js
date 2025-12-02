// app/utils/create-storefront-token.js
export async function createStorefrontAccessToken(admin) {
  const CREATE_STOREFRONT_TOKEN = `
    mutation storefrontAccessTokenCreate($input: StorefrontAccessTokenInput!) {
      storefrontAccessTokenCreate(input: $input) {
        storefrontAccessToken {
          accessToken
          accessScopes
          createdAt
          id
          title
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  try {
    const response = await admin.graphql(CREATE_STOREFRONT_TOKEN, {
      variables: {
        input: {
          title: "3D Printing App - Metafields Access",
          accessScopes: [
            "unauthenticated_read_shop_metafields"
          ]
        }
      }
    });

    const { data } = await response.json();
    
    if (data.storefrontAccessTokenCreate.userErrors.length > 0) {
      throw new Error(data.storefrontAccessTokenCreate.userErrors[0].message);
    }

    return data.storefrontAccessTokenCreate.storefrontAccessToken;
    
  } catch (error) {
    console.error('Error creating storefront access token:', error);
    throw error;
  }
}

// Usage in your setup
export async function ensureStorefrontToken(admin) {
  try {
    // First, check if we already have a token stored
    const existingToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
    
    if (existingToken && existingToken !== 'your_storefront_access_token_here') {
      console.log('Using existing storefront token');
      return existingToken;
    }

    // Create a new token
    console.log('Creating new storefront access token...');
    const tokenData = await createStorefrontAccessToken(admin);
    
    console.log('Storefront access token created:', {
      id: tokenData.id,
      title: tokenData.title,
      scopes: tokenData.accessScopes,
      token: tokenData.accessToken.substring(0, 10) + '...' // Don't log full token
    });

    // Note: You'll need to manually add this to your .env file
    console.log('Add this to your .env file:');
    console.log(`SHOPIFY_STOREFRONT_ACCESS_TOKEN=${tokenData.accessToken}`);
    
    return tokenData.accessToken;
    
  } catch (error) {
    console.error('Failed to ensure storefront token:', error);
    throw error;
  }
}