// app/routes/api.webhooks.orders.create.jsx
import { json } from "@remix-run/node";
import crypto from "crypto";

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.text();
    const signature = request.headers.get("X-Shopify-Hmac-Sha256");
    const shop = request.headers.get("X-Shopify-Shop-Domain");
    
    // Verify webhook signature
    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("SHOPIFY_WEBHOOK_SECRET not configured");
      return json({ error: "Webhook secret not configured" }, { status: 500 });
    }
    
    const generatedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(body)
      .digest("base64");
    
    if (signature !== generatedSignature) {
      console.error("Invalid webhook signature");
      return json({ error: "Invalid signature" }, { status: 401 });
    }
    
    const order = JSON.parse(body);
    console.log(`Processing order webhook for shop: ${shop}, order: ${order.order_number}`);
    
    // Process each line item to find 3D print orders
    const printOrders = [];
    
    for (const lineItem of order.line_items) {
      const properties = lineItem.properties || [];
      
      // Check if this is a 3D print order
      const is3DPrint = properties.find(p => p.name === '_is_3d_print' && p.value === 'true');
      
      if (is3DPrint) {
        const printOrder = await create3DPrintOrder(order, lineItem, shop);
        if (printOrder) {
          printOrders.push(printOrder);
        }
      }
    }
    
    if (printOrders.length > 0) {
      console.log(`Created ${printOrders.length} 3D print orders for shop: ${shop}`);
    }
    
    return json({ success: true, ordersCreated: printOrders.length });
    
  } catch (error) {
    console.error("Error processing order webhook:", error);
    return json({ error: error.message }, { status: 500 });
  }
}

async function create3DPrintOrder(order, lineItem, shop) {
  try {
    const properties = lineItem.properties || [];
    
    // Extract properties
    const getPropertyValue = (name) => {
      const prop = properties.find(p => p.name === name);
      return prop ? prop.value : null;
    };
    
    const customPrice = getPropertyValue('_custom_price');
    const printSettings = getPropertyValue('_print_settings');
    const customerEmail = getPropertyValue('_customer_email');
    const customerName = getPropertyValue('_customer_name');
    const fileName = getPropertyValue('_file_name');
    
    // Generate unique order ID
    const orderId = `3dp_${crypto.randomUUID()}`;
    const orderNumber = `3DP-${order.order_number}-${lineItem.id}`;
    
    // Parse print settings
    let parsedPrintSettings = null;
    let priceBreakdown = null;
    
    if (printSettings) {
      try {
        parsedPrintSettings = JSON.parse(printSettings);
        if (parsedPrintSettings.breakdown) {
          priceBreakdown = JSON.parse(parsedPrintSettings.breakdown);
          delete parsedPrintSettings.breakdown; // Remove from settings
        }
      } catch (e) {
        console.error("Error parsing print settings:", e);
      }
    }
    
    // Create print order object
    const printOrder = {
      id: orderId,
      orderNumber: orderNumber,
      shopifyOrderId: order.id.toString(),
      shopifyLineItemId: lineItem.id.toString(),
      customerName: customerName || `${order.customer?.first_name || ''} ${order.customer?.last_name || ''}`.trim(),
      customerEmail: customerEmail || order.customer?.email,
      customerPhone: order.customer?.phone,
      status: 'Pending',
      totalPrice: parseFloat(customPrice || lineItem.price),
      currency: order.currency,
      fileName: fileName,
      fileUrl: null, // Will be populated when file is uploaded
      printSettings: parsedPrintSettings,
      priceBreakdown: priceBreakdown,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    // Add to shop's orders metafield using Admin API
    await addOrderToMetafield(printOrder, shop);
    
    console.log(`Created 3D print order: ${orderNumber} for shop: ${shop}`);
    return printOrder;
    
  } catch (error) {
    console.error("Error creating 3D print order:", error);
    throw error;
  }
}

async function addOrderToMetafield(printOrder, shopDomain) {
  try {
    // We'll need to use the Admin API here, but we don't have access to the admin session
    // in the webhook context. For now, we'll use a simplified approach.
    
    // In a production app, you'd want to:
    // 1. Store the access token securely for each shop
    // 2. Use that token to make Admin API calls from webhooks
    // 3. Or queue this operation for background processing
    
    console.log(`Order ${printOrder.orderNumber} ready to be added to metafields for ${shopDomain}`);
    
    // For now, we'll return success and handle the metafield update
    // when the admin loads the orders page
    return true;
    
  } catch (error) {
    console.error("Error adding order to metafield:", error);
    throw error;
  }
}