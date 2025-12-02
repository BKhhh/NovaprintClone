// app/routes/api.admin.download-3d-file.$fileId.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { readFile, access } from "fs/promises";
import path from "path";
import { constants } from "fs";

// Create uploads directory path relative to app root
const UPLOADS_DIR = path.join(process.cwd(), "uploads", "3d-files");

export async function loader({ params, request }) {
  try {
    const { admin, session } = await authenticate.admin(request);
    const { fileId } = params;
    
    if (!fileId) {
      return json({ error: "File ID required" }, { status: 400 });
    }

    // Get file information from metafield
    const GET_FILES = `
      query getFilesMetafield {
        shop {
          metafield(namespace: "printing_app", key: "uploaded_files") {
            value
          }
        }
      }
    `;

    const response = await admin.graphql(GET_FILES);
    const { data } = await response.json();
    
    let files = [];
    if (data.shop.metafield?.value) {
      try {
        files = JSON.parse(data.shop.metafield.value);
      } catch (e) {
        console.error("Error parsing files:", e);
        return json({ error: "Failed to parse files" }, { status: 500 });
      }
    }

    // Find the specific file
    const fileRecord = files.find(f => f.id === fileId);
    
    if (!fileRecord) {
      return json({ error: "File not found in records" }, { status: 404 });
    }

    const filePath = path.join(UPLOADS_DIR, fileRecord.filename);

    try {
      // Check if file exists
      await access(filePath, constants.F_OK);
      
      // Read the file
      const fileBuffer = await readFile(filePath);
      
      // Determine content type based on file extension
      let contentType = 'application/octet-stream';
      const ext = path.extname(fileRecord.filename).toLowerCase();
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

      // Return the file with appropriate headers
      return new Response(fileBuffer, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${fileRecord.originalName}"`,
          'Content-Length': fileBuffer.byteLength.toString(),
          'Cache-Control': 'private, no-cache'
        }
      });
      
    } catch (fileError) {
      console.error("Error reading file:", fileError);
      
      if (fileError.code === 'ENOENT') {
        return json({ error: "File not found on disk" }, { status: 404 });
      }
      
      return json({ error: "Failed to read file" }, { status: 500 });
    }
    
  } catch (error) {
    console.error("Error downloading file:", error);
    return json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}