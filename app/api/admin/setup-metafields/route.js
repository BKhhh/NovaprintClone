// app/api/admin/setup-metafields/route.js
import { authenticate } from "@shopify/shopify-app-remix/server";
import { setupMetafieldDefinitions } from "../../../utils/setup-metafield-definitions";

export async function POST(request) {
  try {
    const { admin } = await authenticate.admin(request);
    
    const definitions = await setupMetafieldDefinitions(admin);
    
    return Response.json({
      success: true,
      definitions
    });
    
  } catch (error) {
    console.error('Error in setup-metafields route:', error);
    return Response.json(
      { error: 'Failed to setup metafield definitions' },
      { status: 500 }
    );
  }
}
