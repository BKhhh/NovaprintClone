// app/routes/api.admin.3d-print-orders.delete.jsx (NEW)
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  
  if (request.method !== "DELETE") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }
  
  try {
    const { orderId, orderIds } = await request.json();
    
    // Handle both single and bulk delete
    const idsToDelete = orderId ? [orderId] : (orderIds || []);
    
    if (idsToDelete.length === 0) {
      return json({ error: "No order IDs provided" }, { status: 400 });
    }
    
    // Get current orders and shop info
    const GET_ORDERS = `
      query getOrdersMetafield {
        shop {
          id
          metafield(namespace: "printing_app", key: "orders") {
            id
            value
          }
        }
      }
    `;
    
    const response = await admin.graphql(GET_ORDERS);
    const { data } = await response.json();
    
    let orders = [];
    const shopId = data.shop.id;
    
    if (data.shop.metafield?.value) {
      try {
        orders = JSON.parse(data.shop.metafield.value);
      } catch (e) {
        console.error("Error parsing orders:", e);
      }
    }
    
    // Filter out the orders to delete
    const initialCount = orders.length;
    orders = orders.filter(order => !idsToDelete.includes(order.id));
    const deletedCount = initialCount - orders.length;
    
    if (deletedCount === 0) {
      return json({ error: "No matching orders found to delete" }, { status: 404 });
    }
    
    // Save back to metafield
    const UPDATE_ORDERS = `
      mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            value
          }
          userErrors {
            field
            message
          }
        }
      }
    `;
    
    const updateResponse = await admin.graphql(UPDATE_ORDERS, {
      variables: {
        metafields: [{
          namespace: "printing_app",
          key: "orders",
          type: "json",
          value: JSON.stringify(orders),
          ownerId: shopId
        }]
      }
    });
    
    const updateResult = await updateResponse.json();
    
    if (updateResult.data.metafieldsSet.userErrors.length > 0) {
      console.error('Metafield update errors:', updateResult.data.metafieldsSet.userErrors);
      return json({ error: "Failed to delete orders" }, { status: 500 });
    }
    
    return json({
      success: true,
      message: `${deletedCount} order(s) deleted successfully`,
      deletedCount
    });
    
  } catch (error) {
    console.error("Error deleting orders:", error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}