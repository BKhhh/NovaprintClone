import { json } from "@remix-run/node";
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
  }
}

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    await ensureUploadDir();

    const formData = await request.formData();
    const file = formData.get("file");
    const shopDomain = formData.get("shop");

    if (!file) {
      return json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file
    const fileExtension = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(fileExtension)) {
      return json({ 
        error: `Invalid file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}` 
      }, { status: 400 });
    }

    // Check file size
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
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

    console.log("✅ File uploaded successfully:", {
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
      filePath: filePath,
      message: "File uploaded successfully"
    });

  } catch (error) {
    console.error("❌ File upload error:", error);
    return json({ 
      error: "Failed to upload file", 
      details: error.message 
    }, { status: 500 });
  }
}

// Health check
export async function loader() {
  return json({ 
    status: "ready",
    endpoint: "upload-file",
    allowedFormats: ALLOWED_EXTENSIONS,
    maxSize: `${MAX_FILE_SIZE / 1024 / 1024}MB`
  });
}