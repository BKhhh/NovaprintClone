// app/routes/api.admin.3d-print-orders.status.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  
  if (request.method !== "PUT") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }
  
  try {
    const { orderId, status } = await request.json();
    
    if (!orderId || !status) {
      return json({ error: "Missing required fields" }, { status: 400 });
    }
    
    // Valid status values
    const validStatuses = ["Pending", "In Progress", "Completed", "Cancelled"];
    if (!validStatuses.includes(status)) {
      return json({ error: "Invalid status" }, { status: 400 });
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
    
    // Find and update the order
    const orderIndex = orders.findIndex(order => order.id === orderId);
    if (orderIndex === -1) {
      return json({ error: "Order not found" }, { status: 404 });
    }
    
    // Update order status and timestamp
    orders[orderIndex].status = status;
    orders[orderIndex].updatedAt = new Date().toISOString();
    
    // Save back to metafield using metafieldsSet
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
      return json({ error: "Failed to update order" }, { status: 500 });
    }
    
    return json({
      success: true,
      message: `Order ${orderId} updated to ${status}`
    });
    
  } catch (error) {
    console.error("Error updating order status:", error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}