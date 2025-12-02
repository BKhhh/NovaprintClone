import { json } from "@remix-run/node";
import fs from "fs";
import path from "path";
import { authenticate } from "../shopify.server";
import { PassThrough } from "stream";

export async function loader({ request, params }) {
  try {
    // Authenticate the request
    const { admin } = await authenticate.admin(request);

    const { orderId, fileToken } = params;
    
    if (!orderId || !fileToken) {
      return json({ error: "Order ID and file token are required" }, { status: 400 });
    }
    
    // Get order details to verify the file token
    const response = await admin.graphql(
      `#graphql
      query getOrder($id: ID!) {
        order(id: $id) {
          id
          name
          lineItems(first: 10) {
            edges {
              node {
                customAttributes {
                  key
                  value
                }
              }
            }
          }
        }
      }`,
      {
        variables: {
          id: orderId,
        },
      }
    );

    const data = await response.json();
    const order = data.data.order;

    if (!order) {
      return json({ error: "Order not found" }, { status: 404 });
    }

    // Find the 3D print line item
    const lineItem = order.lineItems.edges.find(({ node }) => 
      node.customAttributes.some(attr => attr.key === "_is_3d_print" && attr.value === "true")
    )?.node;

    if (!lineItem) {
      return json({ error: "No 3D print item found in this order" }, { status: 404 });
    }

    // Get the file ID from the line item
    const fileId = lineItem.customAttributes.find(attr => attr.key === "_file_id")?.value;
    const fileName = lineItem.customAttributes.find(attr => attr.key === "_file_name")?.value;

    if (!fileId || fileId !== fileToken) {
      return json({ error: "Invalid file token" }, { status: 403 });
    }

    // Find the file in the uploads directory
    const uploadsDir = path.join(process.cwd(), "public/uploads");
    const files = fs.readdirSync(uploadsDir);
    
    // Look for a file that contains the fileId
    const targetFile = files.find(file => file.includes(fileId));
    
    if (!targetFile) {
      return json({ error: "File not found on server" }, { status: 404 });
    }

    const filePath = path.join(uploadsDir, targetFile);
    
    // Determine content type based on file extension
    const ext = path.extname(fileName || targetFile).toLowerCase();
    let contentType = "application/octet-stream"; // Default
    
    switch (ext) {
      case ".stl":
        contentType = "application/vnd.ms-pki.stl";
        break;
      case ".obj":
        contentType = "application/x-tgif";
        break;
      case ".3mf":
        contentType = "application/vnd.ms-package.3dmanufacturing-3dmodel+xml";
        break;
    }
    
    // Instead of using Response, redirect to the file's public URL
    // This assumes your uploads directory is accessible via your public path
    return json(
      { 
        success: true,
        fileUrl: `/uploads/${targetFile}`,
        fileName: fileName || targetFile,
        contentType: contentType
      },
      { 
        headers: {
          "Content-Type": "application/json",
          "X-File-Name": fileName || targetFile,
          "X-Content-Type": contentType
        }
      }
    );
    
  } catch (error) {
    console.error("File download error:", error);
    return json({ 
      error: "Failed to download file: " + (error.message || "Unknown error") 
    }, { status: 500 });
  }
}