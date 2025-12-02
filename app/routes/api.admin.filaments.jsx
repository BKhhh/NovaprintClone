import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { ShopifyPrintingService } from "../services/shopify-printing.service.js";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const data = await request.json();
  
  try {
    const service = new ShopifyPrintingService(admin);
    
    switch (request.method) {
      case "POST":
        // Create new filament
        const newFilament = await service.addFilament({
          name: data.name,
          type: data.type,
          color: data.color,
          rate: parseFloat(data.rate)
        });
        return json({ success: true, filament: newFilament });
        
      case "PUT":
        // Update existing filament
        const updatedFilament = await service.updateFilament(data.id, {
          name: data.name,
          type: data.type,
          color: data.color,
          rate: parseFloat(data.rate)
        });
        return json({ success: true, filament: updatedFilament });
        
      case "PATCH":
        // Toggle filament status
        const toggledFilament = await service.toggleFilamentStatus(data.id);
        return json({ success: true, filament: toggledFilament });
        
      case "DELETE":
        // Delete filament
        await service.deleteFilament(data.id);
        return json({ success: true });
        
      default:
        return json({ error: "Method not allowed" }, { status: 405 });
    }
  } catch (error) {
    console.error("Error managing filament:", error);
    return json({ 
      success: false, 
      error: "Failed to manage filament" 
    }, { status: 500 });
  }
};