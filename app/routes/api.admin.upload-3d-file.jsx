// app/routes/api.admin.upload-3d-file.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";

// Create uploads directory path relative to app root
const UPLOADS_DIR = path.join(process.cwd(), "uploads", "3d-files");

// Ensure uploads directory exists
async function ensureUploadsDir() {
  try {
    await mkdir(UPLOADS_DIR, { recursive: true });
  } catch (error) {
    console.error("Error creating uploads directory:", error);
  }
}

// Validate file type
function validateFileType(filename) {
  const allowedExtensions = ['.stl', '.obj', '.3mf'];
  const ext = path.extname(filename).toLowerCase();
  return allowedExtensions.includes(ext);
}

// Generate unique filename to prevent conflicts
function generateUniqueFilename(originalFilename) {
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalFilename);
  const baseName = path.basename(originalFilename, ext);
  // Remove special characters and spaces
  const cleanBaseName = baseName.replace(/[^a-zA-Z0-9-_]/g, '_');
  return `${cleanBaseName}_${timestamp}_${randomString}${ext}`;
}

export async function action({ request }) {
  console.log("=== UPLOAD API CALLED ===");
  
  try {
    // Authenticate admin access
    const { admin, session } = await authenticate.admin(request);
    console.log("Authentication successful");
    
    if (request.method !== "POST") {
      console.log("Invalid method:", request.method);
      return json({ error: "Method not allowed" }, { status: 405 });
    }

    // Ensure uploads directory exists
    await ensureUploadsDir();
    console.log("Upload directory ready");

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file");
    const orderId = formData.get("orderId");
    const customerInfo = formData.get("customerInfo");

    console.log("Form data parsed:", {
      hasFile: !!file,
      fileName: file?.name,
      fileSize: file?.size,
      orderId
    });

    if (!file || !(file instanceof File)) {
      return json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    if (!validateFileType(file.name)) {
      return json({ 
        error: "Invalid file type. Only .stl, .obj, and .3mf files are allowed." 
      }, { status: 400 });
    }

    // Check file size (50MB limit)
    const maxSize = 50 * 1024 * 1024; // 50MB in bytes
    if (file.size > maxSize) {
      return json({ 
        error: "File too large. Maximum size is 50MB." 
      }, { status: 400 });
    }

    // Generate unique filename
    const uniqueFilename = generateUniqueFilename(file.name);
    const filePath = path.join(UPLOADS_DIR, uniqueFilename);

    console.log("Saving file to:", filePath);

    try {
      // Convert file to buffer and save
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      await writeFile(filePath, buffer);

      console.log("File saved successfully");

      // Create file record
      const fileRecord = {
        id: crypto.randomUUID(),
        originalName: file.name,
        filename: uniqueFilename,
        filepath: filePath,
        size: file.size,
        mimeType: file.type,
        uploadedAt: new Date().toISOString(),
        orderId: orderId || null,
        customerInfo: customerInfo ? JSON.parse(customerInfo) : null
      };

      console.log("File record created:", fileRecord.id);


      
      return json({
        success: true,
        file: {
          id: fileRecord.id,
          originalName: file.name,
          filename: uniqueFilename,
          size: file.size,
          localPath: `/api/admin/download-3d-file/${fileRecord.id}`,
          uploadedAt: fileRecord.uploadedAt
        }
      });

    } catch (fileError) {
      console.error("Error saving file:", fileError);
      return json({ 
        error: "Failed to save file to disk: " + fileError.message 
      }, { status: 500 });
    }

  } catch (error) {
    console.error("Upload error:", error);
    return json({
      success: false,
      error: error.message || "Failed to upload file"
    }, { status: 500 });
  }
}

// Health check endpoint
export async function loader({ request }) {
  try {
    const { admin, session } = await authenticate.admin(request);
    return json({ 
      status: "Upload API is working",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return json({ 
      error: "Authentication failed",
      message: error.message 
    }, { status: 401 });
  }
}