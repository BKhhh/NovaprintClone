// app/routes/api.admin.printing-settings.jsx - Using Shopify GraphQL
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { ShopifyPrintingService } from "../services/shopify-printing.service.js";

// Handle GET request - Load existing settings
export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  
  try {
    const service = new ShopifyPrintingService(admin);
    
    // Get printing parameters and filaments from Shopify metafields
    const parameters = await service.getPrintingParameters();
    const filaments = await service.getFilaments();
    
    return json({
      success: true,
      parameters,
      filaments
    });
  } catch (error) {
    console.error("Error loading printing settings:", error);
    return json({ 
      success: false, 
      error: "Failed to load settings" 
    }, { status: 500 });
  }
};

// Handle POST request - Save settings
export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  
  if (request.method === "POST") {
    try {
      const data = await request.json();
      const service = new ShopifyPrintingService(admin);
      
      // Update printing parameters in Shopify metafields
      if (data.parameters) {
        await service.updatePrintingParameters({
          basePrice: parseFloat(data.parameters.basePrice),
          infillRate: parseFloat(data.parameters.infillRate),
          wallRate: parseFloat(data.parameters.wallRate),
          timeRate: parseFloat(data.parameters.timeRate)
        });
      }
      
      return json({ 
        success: true, 
        message: "Settings saved successfully" 
      });
    } catch (error) {
      console.error("Error saving printing settings:", error);
      return json({ 
        success: false, 
        error: "Failed to save settings" 
      }, { status: 500 });
    }
  }
  
  return json({ error: "Method not allowed" }, { status: 405 });
};