// api/storefront/printing-config.js - Get configuration for storefront
import { json } from "@remix-run/node";
import { db } from "../../db.server";

export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const shop = url.searchParams.get("shop");
    
    if (!shop) {
      return json({ error: "Shop parameter required" }, { status: 400 });
    }
    
    // Add .myshopify.com if not present
    const shopDomain = shop.includes('.myshopify.com') ? shop : `${shop}.myshopify.com`;
    
    // Get printing parameters
    const parametersQuery = `
      SELECT base_price, infill_rate, wall_rate, time_rate
      FROM printing_parameters 
      WHERE shop_domain = ?
    `;
    
    const parameters = await db.prepare(parametersQuery).get(shopDomain);
    
    // Get active filaments
    const filamentsQuery = `
      SELECT id, name, type, color, rate, status
      FROM filaments 
      WHERE shop_domain = ? AND status = 'active'
      ORDER BY type, name, color
    `;
    
    const filaments = await db.prepare(filamentsQuery).all(shopDomain);
    
    return json({
      success: true,
      parameters: parameters ? {
        basePrice: parseFloat(parameters.base_price),
        infillRate: parseFloat(parameters.infill_rate),
        wallRate: parseFloat(parameters.wall_rate),
        timeRate: parseFloat(parameters.time_rate)
      } : null,
      filaments: filaments || []
    });
    
  } catch (error) {
    console.error("Error fetching storefront config:", error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}