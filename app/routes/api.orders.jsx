import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  // Only allow POST requests
  if (request.method !== "POST") {
    return json({ success: false, error: "Method not allowed" }, { status: 405 });
  }
  
  try {
    // Get session
    const { session, admin } = await authenticate.public.appProxy(request);

    if (!session) {
      return json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse JSON request body
    const { customerInfo, printSettings, totalPrice, priceBreakdown, fileInfo } = await request.json();
    
    // Validate required data
    if (!fileInfo || !fileInfo.id) {
      return json({ success: false, error: "No file information provided" }, { status: 400 });
    }

    // Create a draft order via Shopify Admin API
    const response = await admin.graphql(
      `#graphql
      mutation draftOrderCreate($input: DraftOrderInput!) {
        draftOrderCreate(input: $input) {
          draftOrder {
            id
            name
          }
          userErrors {
            field
            message
          }
        }
      }`,
      {
        variables: {
          input: {
            email: customerInfo.email || null,
            note: `3D Print Order - ${fileInfo.originalName}`,
            lineItems: [
              {
                title: "Custom 3D Print",
                quantity: 1,
                originalUnitPrice: totalPrice,
                customAttributes: [
                  { key: "_is_3d_print", value: "true" },
                  { key: "_file_id", value: fileInfo.id },
                  { key: "_file_name", value: fileInfo.originalName },
                  { key: "Infill Density", value: printSettings.infill || "20%" },
                  { key: "Wall Thickness", value: printSettings.wallThickness || "1.2mm" },
                  { key: "Material", value: printSettings.material || "Standard PLA" },
                  { key: "Print Time", value: printSettings.printTime || "Unknown" },
                  { key: "Weight", value: printSettings.weight || "Unknown" },
                  { key: "_custom_price", value: totalPrice.toString() },
                  { key: "Total Price", value: `$${totalPrice}` }
                ]
              }
            ],
            metafields: [
              {
                namespace: "3d_print",
                key: "status",
                value: "New",
                type: "single_line_text_field",
              }
            ],
            customAttributes: [
              { key: "_is_3d_print_order", value: "true" }
            ]
          }
        }
      }
    );

    const result = await response.json();
    
    if (result.data.draftOrderCreate.userErrors.length > 0) {
      throw new Error(result.data.draftOrderCreate.userErrors[0].message);
    }

    const order = result.data.draftOrderCreate.draftOrder;
    
    // Return success response with order data
    return json({
      success: true,
      order: {
        id: order.id,
        orderNumber: order.name,
        status: "New"
      }
    });
    
  } catch (error) {
    console.error("Order creation error:", error);
    
    return json({ 
      success: false, 
      error: error.message || "Failed to create order" 
    }, { status: 500 });
  }
}

export async function loader() {
  return json({ message: "Method not allowed" }, { status: 405 });
}