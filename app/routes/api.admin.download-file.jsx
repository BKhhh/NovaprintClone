import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const COMPLETED_DIR = path.join(process.cwd(), "uploads", "3d-files", "completed");

export async function loader({ request }) {
  console.log("📥 Download request received");
  
  try {
    // Authenticate admin request
    const { admin, session } = await authenticate.admin(request);
    console.log("✅ Authentication successful");

    const url = new URL(request.url);
    const fileName = url.searchParams.get("file");
    const completed = url.searchParams.get("completed") === "true";

    console.log("📁 Requested file:", fileName);
    console.log("📂 Directory:", completed ? "completed" : "temp");

    if (!fileName) {
      console.error("❌ No file name provided");
      return json({ error: "File name required" }, { status: 400 });
    }

    // Security: Prevent path traversal
    const sanitizedFileName = path.basename(fileName);
    const baseDir = completed ? COMPLETED_DIR : UPLOAD_DIR;
    const filePath = path.join(baseDir, sanitizedFileName);

    console.log("🔍 Looking for file at:", filePath);
    console.log("📂 Base directory:", baseDir);

    // Ensure file exists and is within allowed directory
    if (!filePath.startsWith(baseDir)) {
      console.error("❌ Invalid file path - potential traversal attack");
      return json({ error: "Invalid file path" }, { status: 403 });
    }

    if (!existsSync(filePath)) {
      console.error("❌ File not found at path:", filePath);
      
      // List files in directory to help debug
      try {
        const fs = await import("fs");
        const files = fs.readdirSync(baseDir);
        console.log("📋 Files in directory:", files);
      } catch (e) {
        console.error("Could not list directory:", e);
      }
      
      return json({ 
        error: "File not found", 
        path: filePath,
        directory: baseDir 
      }, { status: 404 });
    }

    // Read file
    console.log("📖 Reading file...");
    const fileBuffer = await readFile(filePath);
    const fileExtension = path.extname(sanitizedFileName);

    console.log("✅ File read successfully, size:", fileBuffer.length, "bytes");

    // Determine content type
    const contentTypes = {
      ".stl": "application/vnd.ms-pki.stl",
      ".obj": "application/object",
      ".3mf": "application/vnd.ms-package.3dmanufacturing-3dmodel+xml"
    };
    const contentType = contentTypes[fileExtension] || "application/octet-stream";

    console.log("✅ Sending file download:", sanitizedFileName);

    // Return file as download
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${sanitizedFileName}"`,
        "Content-Length": fileBuffer.length.toString(),
      },
    });

  } catch (error) {
    console.error("❌ File download error:", error);
    console.error("Error stack:", error.stack);
    return json({ 
      error: "Failed to download file", 
      details: error.message,
      stack: error.stack
    }, { status: 500 });
  }
}