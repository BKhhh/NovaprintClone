import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import crypto from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_EXTENSIONS = [".stl", ".obj", ".3mf"];

// Ensure upload directory exists
async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
    console.log("✅ Created upload directory:", UPLOAD_DIR);
  }
}

export async function loader({ request, params }) {
  console.log("🔥 APP PROXY GET:", request.url);
  
  try {
    const { liquid, session } = await authenticate.public.appProxy(request);
    
    return json({ 
      status: "ready",
      message: "3D Print App Proxy Active",
      shop: session?.shop || 'unknown',
      endpoint: params["*"] || "root",
      allowedFormats: ALLOWED_EXTENSIONS,
      maxSize: `${MAX_FILE_SIZE / 1024 / 1024}MB`
    }, {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    });
  } catch (error) {
    console.error("❌ Proxy error:", error);
    return json({ error: error.message }, { status: 500 });
  }
}

export async function action({ request, params }) {
  console.log("🔥 APP PROXY POST:", request.url);
  
  try {
    const { liquid, session } = await authenticate.public.appProxy(request);
    
    const splat = params["*"] || "";
    console.log("📍 Path:", splat);
    
    // Route to upload handler
    if (splat.includes('upload-file')) {
      return await handleFileUpload(request, session);
    }

    return json({ error: "Endpoint not found" }, { status: 404 });
  } catch (error) {
    console.error("❌ Action error:", error);
    return json({ error: error.message }, { status: 500 });
  }
}

// File upload handler
async function handleFileUpload(request, session) {
  try {
    await ensureUploadDir();

    const contentType = request.headers.get("content-type");
    
    if (!contentType || !contentType.includes("multipart/form-data")) {
      return json({ 
        error: "Invalid content type. Expected multipart/form-data" 
      }, { status: 400 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const shopDomain = session?.shop || formData.get("shop") || "unknown";

    if (!file) {
      return json({ error: "No file provided" }, { status: 400 });
    }

    console.log("📁 File received:", file.name, "Size:", file.size);

    // Validate file extension
    const fileExtension = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(fileExtension)) {
      return json({ 
        error: `Invalid file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}` 
      }, { status: 400 });
    }

    // Get file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Check file size
    if (buffer.length > MAX_FILE_SIZE) {
      return json({ 
        error: `File too large. Maximum size: ${MAX_FILE_SIZE / 1024 / 1024}MB` 
      }, { status: 400 });
    }

    // Generate unique filename
    const fileId = crypto.randomUUID();
    const timestamp = Date.now();
    const sanitizedOriginalName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueFileName = `${timestamp}_${fileId}_${sanitizedOriginalName}`;
    const filePath = path.join(UPLOAD_DIR, uniqueFileName);

    // Save file
    await writeFile(filePath, buffer);

    console.log("✅ File saved successfully:", {
      fileId,
      originalName: file.name,
      savedAs: uniqueFileName,
      size: (buffer.length / 1024 / 1024).toFixed(2) + " MB",
      shop: shopDomain
    });

    return json({
      success: true,
      fileId,
      fileName: file.name,
      savedFileName: uniqueFileName,
      fileSize: buffer.length,
      message: "File uploaded successfully"
    }, {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    });

  } catch (error) {
    console.error("❌ File upload error:", error);
    return json({ 
      error: "Failed to upload file", 
      details: error.message 
    }, { status: 500 });
  }
}