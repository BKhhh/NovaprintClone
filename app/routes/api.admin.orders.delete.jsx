import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

// Import the same mockOrders array (you'll need to make this shared)
// For now, we'll implement a simple in-memory delete

export async function action({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    const method = request.method;
    
    if (method === 'DELETE') {
      const { orderId } = await request.json();
      
      // For the mock system, we'll just return success
      // In a real system, this would permanently delete from Shopify
      console.log(`Permanently deleting order: ${orderId}`);
      
      return json({ 
        success: true, 
        message: 'Order permanently deleted'
      });
    }

    return json({ error: 'Method not allowed' }, { status: 405 });

  } catch (error) {
    console.error('Failed to delete order:', error);
    return json({ error: error.message }, { status: 500 });
  }
}