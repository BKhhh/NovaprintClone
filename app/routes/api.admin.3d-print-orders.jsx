import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    
    // Test the simplest possible order query
    const response = await admin.graphql(`
      query {
        orders(first: 1) {
          edges {
            node {
              id
              name
            }
          }
        }
      }
    `);

    const data = await response.json();
    
    if (data.errors) {
      console.error('GraphQL Errors:', data.errors);
      throw new Error(data.errors[0].message);
    }

    // If we get here, it worked!
    return json({
      success: true,
      message: "Order access working!",
      orderCount: data.data.orders.edges.length,
      orders: [], // Return empty for now
      totalOrders: 0,
      totalPages: 1,
      currentPage: 1,
    });

  } catch (error) {
    console.error('API Error:', error);
    return json({ 
      error: error.message,
      orders: [], 
      totalOrders: 0, 
      totalPages: 1, 
      currentPage: 1 
    }, { status: 500 });
  }
}

export async function action({ request }) {
  return json({ success: true });
}