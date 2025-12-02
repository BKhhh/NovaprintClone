// app/routes/api.admin.3d-print-orders.$orderId.download.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function loader({ params, request }) {
  const { admin, session } = await authenticate.admin(request);
  const { orderId } = params;
  
  try {
    // Get orders from metafield
    const GET_ORDERS = `
      query getOrdersMetafield {
        shop {
          metafield(namespace: "printing_app", key: "orders") {
            value
          }
        }
      }
    `;
    
    const response = await admin.graphql(GET_ORDERS);
    const { data } = await response.json();
    
    let orders = [];
    if (data.shop.metafield?.value) {
      try {
        orders = JSON.parse(data.shop.metafield.value);
      } catch (e) {
        console.error("Error parsing orders:", e);
        return json({ error: "Failed to parse orders" }, { status: 500 });
      }
    }
    
    // Find the specific order
    const order = orders.find(o => o.id === orderId);
    
    if (!order) {
      return json({ error: "Order not found" }, { status: 404 });
    }
    
    if (!order.fileUrl) {
      return json({ error: "No file associated with this order" }, { status: 404 });
    }
    
    // For Google Cloud Storage URLs, redirect directly
    if (order.fileUrl.includes('googleapis.com') || order.fileUrl.includes('storage.cloud.google.com')) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: order.fileUrl,
          'Cache-Control': 'no-cache'
        }
      });
    }
    
    // For other storage types, fetch and return the file
    try {
      const fileResponse = await fetch(order.fileUrl);
      
      if (!fileResponse.ok) {
        return json({ error: "File not accessible" }, { status: 404 });
      }
      
      const fileBuffer = await fileResponse.arrayBuffer();
      const fileName = order.fileName || `order-${orderId}-file`;
      
      // Determine content type based on file extension
      let contentType = 'application/octet-stream';
      const ext = fileName.toLowerCase().split('.').pop();
      switch (ext) {
        case 'stl':
          contentType = 'application/sla';
          break;
        case 'obj':
          contentType = 'application/x-tgif';
          break;
        case '3mf':
          contentType = 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml';
          break;
      }
      
      return new Response(fileBuffer, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${fileName}"`,
          'Content-Length': fileBuffer.byteLength.toString()
        }
      });
      
    } catch (fetchError) {
      console.error("Error fetching file:", fetchError);
      return json({ error: "Failed to fetch file" }, { status: 500 });
    }
    
  } catch (error) {
    console.error("Error downloading file:", error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}