import { json, unstable_parseMultipartFormData } from "@remix-run/node";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs";

const uploadsDir = path.join(process.cwd(), "uploads", "3d-files");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const uploadHandler = async ({ name, data, filename, contentType }) => {
  if (name !== "file") return undefined;

  const ext = path.extname(filename || "").toLowerCase();
  const allowedExtensions = ['.stl', '.obj', '.3mf'];
  
  if (!allowedExtensions.includes(ext)) {
    throw new Error("Invalid file type. Only STL, OBJ, and 3MF files are allowed.");
  }

  const fileId = uuidv4();
  const uniqueFilename = `${Date.now()}-${fileId}${ext}`;
  const filePath = path.join(uploadsDir, uniqueFilename);

  const chunks = [];
  for await (const chunk of data) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);

  const maxSize = 50 * 1024 * 1024;
  if (buffer.length > maxSize) {
    throw new Error("File is too large. Maximum size is 50MB.");
  }

  fs.writeFileSync(filePath, buffer);

  const fileRecord = {
    id: fileId,
    originalName: filename,
    filename: uniqueFilename,
    path: filePath,
    size: buffer.length,
    contentType: contentType,
    uploadDate: new Date().toISOString()
  };

  return JSON.stringify(fileRecord);
};

export async function action({ request }) {
  // Set CORS headers for storefront access
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  try {
    const formData = await unstable_parseMultipartFormData(request, uploadHandler);
    const fileJson = formData.get("file");
    
    if (!fileJson) {
      return json({ 
        success: false, 
        error: "No file uploaded" 
      }, { status: 400, headers: corsHeaders });
    }

    const fileRecord = JSON.parse(fileJson);

    console.log('✅ File uploaded successfully:', fileRecord.id);

    return json({
      success: true,
      fileInfo: {
        id: fileRecord.id,
        originalName: fileRecord.originalName,
        filename: fileRecord.filename,
        size: fileRecord.size,
        fileToken: fileRecord.id
      }
    }, { headers: corsHeaders });

  } catch (error) {
    console.error("Upload error:", error);
    
    return json({ 
      success: false, 
      error: error.message || "File upload failed" 
    }, { status: 500, headers: corsHeaders });
  }
}

export async function loader({ request }) {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  return json({ message: "Use POST to upload files" }, { status: 200, headers: corsHeaders });
}