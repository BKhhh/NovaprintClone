import { authenticate } from "../shopify.server";
import { readFile } from "fs/promises";
import path from "path";

const uploadsDir = path.join(process.cwd(), "uploads", "3d-files");

export async function loader({ request, params }) {
  try {
    await authenticate.admin(request);
    
    const { fileId } = params;
    
    if (!fileId) {
      return new Response("File ID required", { status: 400 });
    }

    // Find the file that contains this fileId
    const fs = await import("fs");
    const files = fs.readdirSync(uploadsDir);
    const targetFile = files.find(f => f.includes(fileId));
    
    if (!targetFile) {
      return new Response("File not found", { status: 404 });
    }

    const filePath = path.join(uploadsDir, targetFile);
    const fileBuffer = await readFile(filePath);
    
    // Determine content type based on extension
    const ext = path.extname(targetFile).toLowerCase();
    let contentType = 'application/octet-stream';
    
    switch (ext) {
      case '.stl':
        contentType = 'application/sla';
        break;
      case '.obj':
        contentType = 'application/x-tgif';
        break;
      case '.3mf':
        contentType = 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml';
        break;
    }

    // Extract original filename from the saved filename (remove timestamp and UUID)
    const originalName = targetFile.split('-').slice(1).join('-');

    return new Response(fileBuffer, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${originalName}"`,
        'Content-Length': fileBuffer.byteLength.toString(),
      }
    });

  } catch (error) {
    console.error("Download error:", error);
    return new Response(error.message || "Failed to download file", { status: 500 });
  }
}