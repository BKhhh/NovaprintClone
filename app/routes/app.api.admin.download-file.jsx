import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const COMPLETED_DIR = path.join(process.cwd(), "uploads", "3d-files", "completed");

export async function loader({ request }) {
  try {
    // Authenticate admin request
    const { admin, session } = await authenticate.admin(request);

    const url = new URL(request.url);
    const fileName = url.searchParams.get("file");
    const completed = url.searchParams.get("completed") === "true";

    if (!fileName) {
      return json({ error: "File name required" }, { status: 400 });
    }

    // Security: Prevent path traversal
    const sanitizedFileName = path.basename(fileName);
    const baseDir = completed ? COMPLETED_DIR : UPLOAD_DIR;
    const filePath = path.join(baseDir, sanitizedFileName);

    // Ensure file exists and is within allowed directory
    if (!filePath.startsWith(baseDir)) {
      return json({ error: "Invalid file path" }, { status: 403 });
    }

    if (!existsSync(filePath)) {
      return json({ error: "File not found" }, { status: 404 });
    }

    // Read file
    const fileBuffer = await readFile(filePath);
    const fileExtension = path.extname(sanitizedFileName);

    // Determine content type
    const contentTypes = {
      ".stl": "application/vnd.ms-pki.stl",
      ".obj": "application/object",
      ".3mf": "application/vnd.ms-package.3dmanufacturing-3dmodel+xml"
    };
    const contentType = contentTypes[fileExtension] || "application/octet-stream";

    console.log("✅ File download:", sanitizedFileName);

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
    return json({ 
      error: "Failed to download file", 
      details: error.message 
    }, { status: 500 });
  }
}