// app/routes/api.upload-file.jsx
// Backend route to handle 3D file uploads

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

// Create uploads directory if it doesn't exist
const UPLOADS_DIR = path.join(process.cwd(), "uploads", "3d-files");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const action = async ({ request }) => {
  try {
    // For public route (from theme), we don't authenticate
    // If you want to protect this, add authentication here
    
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, { status: 405 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file) {
      return json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    const allowedExtensions = [".stl", ".obj", ".3mf"];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!hasValidExtension) {
      return json({ error: "Invalid file type. Only .stl, .obj, and .3mf files are allowed." }, { status: 400 });
    }

    // Generate unique file ID
    const fileId = uuidv4();
    const fileExtension = path.extname(file.name);
    const savedFileName = `${fileId}${fileExtension}`;
    const filePath = path.join(UPLOADS_DIR, savedFileName);

    // Convert file to buffer and save
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    fs.writeFileSync(filePath, buffer);

    // Store metadata (you could also store this in a database or Shopify metafield)
    const metadata = {
      fileId: fileId,
      originalName: file.name,
      savedFileName: savedFileName,
      size: file.size,
      uploadedAt: new Date().toISOString(),
    };

    // Save metadata file
    const metadataPath = path.join(UPLOADS_DIR, `${fileId}.json`);
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

    console.log("File uploaded successfully:", metadata);

    return json({
      success: true,
      fileId: fileId,
      fileName: file.name,
      size: file.size,
    });

  } catch (error) {
    console.error("Error uploading file:", error);
    return json({ error: error.message || "Failed to upload file" }, { status: 500 });
  }
};