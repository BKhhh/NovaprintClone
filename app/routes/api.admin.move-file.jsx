import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { rename, access, mkdir } from "fs/promises";
import path from "path";
import { constants } from "fs";
import { existsSync } from "fs";

const TEMP_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const COMPLETED_DIR = path.join(process.cwd(), "uploads", "3d-files", "completed");

// Ensure completed directory exists
async function ensureCompletedDir() {
  if (!existsSync(COMPLETED_DIR)) {
    await mkdir(COMPLETED_DIR, { recursive: true });
    console.log("✅ Created completed directory:", COMPLETED_DIR);
  }
}

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    // Authenticate admin request
    const { admin, session } = await authenticate.admin(request);

    const body = await request.json();
    const { fileName, action: fileAction } = body;

    console.log("📦 Move file request:", { fileName, action: fileAction });

    if (!fileName) {
      return json({ error: "File name required" }, { status: 400 });
    }

    await ensureCompletedDir();

    const sanitizedFileName = path.basename(fileName);
    const sourcePath = path.join(TEMP_DIR, sanitizedFileName);
    const destPath = path.join(COMPLETED_DIR, sanitizedFileName);

    console.log("🔍 Source path:", sourcePath);
    console.log("🎯 Destination path:", destPath);

    // Check if source file exists
    try {
      await access(sourcePath, constants.F_OK);
      console.log("✅ Source file exists");
    } catch {
      console.error("❌ Source file not found");
      return json({ 
        error: "File not found in temp directory",
        path: sourcePath 
      }, { status: 404 });
    }

    if (fileAction === "complete") {
      // Move to completed directory
      await rename(sourcePath, destPath);
      console.log("✅ File moved to completed:", sanitizedFileName);
      
      return json({ 
        success: true, 
        message: "File moved to completed",
        newPath: destPath
      });
    }

    return json({ error: "Invalid action" }, { status: 400 });

  } catch (error) {
    console.error("❌ File move error:", error);
    return json({ 
      error: "Failed to move file", 
      details: error.message 
    }, { status: 500 });
  }
}