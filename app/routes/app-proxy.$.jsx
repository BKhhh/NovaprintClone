import { json } from "@remix-run/node";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const UPLOADS_DIR = path.join(process.cwd(), "uploads", "3d-files");

export const action = async ({ request, params }) => {
  const proxyPath = params["*"]; // Gets the path after /app-proxy/

  if (proxyPath === "upload-file" && request.method === "POST") {
    try {
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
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
        return json({ error: "Invalid file type" }, { status: 400 });
      }

      // Generate unique file ID
      const fileId = uuidv4();
      const fileExtension = path.extname(file.name);
      const savedFileName = `${fileId}${fileExtension}`;
      const filePath = path.join(UPLOADS_DIR, savedFileName);

      // Save file
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      fs.writeFileSync(filePath, buffer);

      // Save metadata
      const metadata = {
        fileId,
        originalName: file.name,
        savedFileName,
        size: file.size,
        uploadedAt: new Date().toISOString(),
      };

      const metadataPath = path.join(UPLOADS_DIR, `${fileId}.json`);
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

      return json({
        success: true,
        fileId,
        fileName: file.name,
        size: file.size,
      });
    } catch (error) {
      console.error("Upload error:", error);
      return json({ error: error.message }, { status: 500 });
    }
  }

  if (proxyPath === "pricing-settings") {
    // Return pricing settings (you can customize this)
    return json({
      settings: {
        parameters: {
          basePrice: 10.0,
          infillRate: 0.05,
          wallRate: 2.5,
          timeRate: 5.0,
        },
      },
      filaments: [
        {
          id: "pla-basic-white",
          name: "Basic White",
          type: "PLA",
          color: "White",
          pricePerGram: 0.025,
        },
        {
          id: "pla-premium-black",
          name: "Premium Black",
          type: "PLA",
          color: "Black",
          pricePerGram: 0.03,
        },
        {
          id: "abs-engineering-grey",
          name: "Engineering Grey",
          type: "ABS",
          color: "Grey",
          pricePerGram: 0.035,
        },
      ],
    });
  }

  return json({ error: "Not found" }, { status: 404 });
};

export const loader = async ({ request, params }) => {
  const proxyPath = params["*"];

  if (proxyPath === "pricing-settings") {
    return json({
      settings: {
        parameters: {
          basePrice: 10.0,
          infillRate: 0.05,
          wallRate: 2.5,
          timeRate: 5.0,
        },
      },
      filaments: [
        {
          id: "pla-basic-white",
          name: "Basic White",
          type: "PLA",
          color: "White",
          pricePerGram: 0.025,
        },
        {
          id: "pla-premium-black",
          name: "Premium Black",
          type: "PLA",
          color: "Black",
          pricePerGram: 0.03,
        },
        {
          id: "abs-engineering-grey",
          name: "Engineering Grey",
          type: "ABS",
          color: "Grey",
          pricePerGram: 0.035,
        },
      ],
    });
  }

  return json({ error: "Not found" }, { status: 404 });
};