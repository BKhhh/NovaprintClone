import { json, unstable_parseMultipartFormData } from "@remix-run/node";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs";
import { authenticate } from "../shopify.server";

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(process.cwd(), "public/uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Create upload handler for Remix
const uploadHandler = async ({ name, data, filename, contentType }) => {
  // Only handle 'file' field
  if (name !== "file") return undefined;

  // Check file type
  const ext = path.extname(filename || "").toLowerCase();
  const allowedExtensions = ['.stl', '.obj', '.3mf'];
  
  if (!allowedExtensions.includes(ext)) {
    throw new Error("Invalid file type. Only STL, OBJ, and 3MF files are allowed.");
  }

  // Generate unique filename
  const fileId = uuidv4();
  const uniqueFilename = `${Date.now()}-${fileId}${ext}`;
  const filePath = path.join(uploadsDir, uniqueFilename);

  // Create file buffer
  const chunks = [];
  for await (const chunk of data) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);

  // Check file size (max 50MB)
  const maxSize = 50 * 1024 * 1024; // 50MB
  if (buffer.length > maxSize) {
    throw new Error("File is too large. Maximum size is 50MB.");
  }

  // Write file to disk
  fs.writeFileSync(filePath, buffer);

  // Store file metadata in a shopify metafield later
  const fileRecord = {
    id: fileId,
    originalName: filename,
    filename: uniqueFilename,
    path: `/uploads/${uniqueFilename}`, // Public URL path
    size: buffer.length,
    contentType: contentType,
    uploadDate: new Date().toISOString()
  };

  // Return the file metadata (will be stored in formData)
  return JSON.stringify(fileRecord);
};

export async function action({ request }) {
  try {
    // Parse multipart form data
    const formData = await unstable_parseMultipartFormData(request, uploadHandler);
    
    // Get uploaded file metadata from formData
    const fileJson = formData.get("file");
    
    if (!fileJson) {
      return json({ 
        success: false, 
        error: "No file uploaded" 
      }, { status: 400 });
    }

    // Parse file record
    const fileRecord = JSON.parse(fileJson);

    // Return success response with file info
    return json({
      success: true,
      fileInfo: {
        id: fileRecord.id,
        originalName: fileRecord.originalName,
        filename: fileRecord.filename,
        size: fileRecord.size,
        path: fileRecord.path,
        fileToken: fileRecord.id // Use the ID as the token for simplicity
      }
    });

  } catch (error) {
    console.error("Upload error:", error);
    
    return json({ 
      success: false, 
      error: error.message || "File upload failed" 
    }, { status: 500 });
  }
}

// Handle preflight OPTIONS request for CORS
export async function loader({ request }) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  return json({ message: "Method not allowed" }, { status: 405 });
}