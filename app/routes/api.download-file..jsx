// app/routes/api.download-file.$fileId.jsx
// Backend route to download 3D files

import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import fs from "fs";
import path from "path";

const UPLOADS_DIR = path.join(process.cwd(), "uploads", "3d-files");

export const loader = async ({ request, params }) => {
  try {
    // Authenticate admin user
    await authenticate.admin(request);

    const { fileId } = params;

    if (!fileId) {
      return json({ error: "File ID is required" }, { status: 400 });
    }

    // Load metadata
    const metadataPath = path.join(UPLOADS_DIR, `${fileId}.json`);
    
    if (!fs.existsSync(metadataPath)) {
      return json({ error: "File not found" }, { status: 404 });
    }

    const metadata = JSON.parse(fs.readFileSync(metadataPath, "utf-8"));
    const filePath = path.join(UPLOADS_DIR, metadata.savedFileName);

    if (!fs.existsSync(filePath)) {
      return json({ error: "File not found" }, { status: 404 });
    }

    // Read file
    const fileBuffer = fs.readFileSync(filePath);

    // Return file as downloadable
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${metadata.originalName}"`,
        "Content-Length": fileBuffer.length.toString(),
      },
    });

  } catch (error) {
    console.error("Error downloading file:", error);
    return json({ error: error.message || "Failed to download file" }, { status: 500 });
  }
};