// app/routes/api.auto-setup-product.js
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { autoSetupCustomProduct } from "../utils/product-setup";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { shop } = session;

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    console.log('Starting auto-setup for shop:', shop);
    
    const result = await autoSetupCustomProduct(admin, shop);
    
    return json({
      ...result,
      message: "Custom 3D printing product created successfully!"
    });
    
  } catch (error) {
    console.error('Auto-setup failed:', error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
};