import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { unlink, access } from "fs/promises";
import path from "path";
import { constants } from "fs";

const TEMP_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const COMPLETED_DIR = path.join(process.cwd(), "uploads", "3d-files", "completed");
const TRASH_DIR = path.join(process.cwd(), "uploads", "3d-files", "trash");

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const { admin, session } = await authenticate.admin(request);

    const body = await request.json();
    const { fileName } = body;

    console.log("🗑️ Delete file request:", fileName);

    if (!fileName) {
      return json({ error: "File name required" }, { status: 400 });
    }

    const sanitizedFileName = path.basename(fileName);
    
    // Check both directories
    let filePath = path.join(TEMP_DIR, sanitizedFileName);
    let foundIn = "temp";
    
    try {
      await access(filePath, constants.F_OK);
    } catch {
      filePath = path.join(COMPLETED_DIR, sanitizedFileName);
      foundIn = "completed";
      
      try {
        await access(filePath, constants.F_OK);
      } catch {
        console.error("❌ File not found in temp or completed");
        return json({ 
          error: "File not found",
          fileName: sanitizedFileName 
        }, { status: 404 });
      }
    }

    console.log(`🔍 File found in ${foundIn}:`, filePath);

    // Delete the file permanently
    await unlink(filePath);
    
    console.log("✅ File deleted:", sanitizedFileName);
    
    return json({ 
      success: true, 
      message: "File deleted successfully",
      fileName: sanitizedFileName,
      location: foundIn
    });

  } catch (error) {
    console.error("❌ File delete error:", error);
    return json({ 
      error: "Failed to delete file", 
      details: error.message 
    }, { status: 500 });
  }
}