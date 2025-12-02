import path from "path";
import fs from "fs";
import express from "express";
import multer from "multer";
import { setupFileRoutes } from "./file-handler.js";

// Your other imports here...

const app = express();

// Set up multer for file uploads - add this before your other middleware
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Create uploads folder if it doesn't exist
    const uploadPath = path.join(process.cwd(), "web/uploads");
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // Generate a unique filename to avoid collisions
    const uniquePrefix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const fileExt = file.originalname.split(".").pop();
    cb(null, `${uniquePrefix}.${fileExt}`);
  }
});

// File filter to only allow 3D model files
const fileFilter = (req, file, cb) => {
  const allowedExtensions = [".stl", ".obj", ".3mf"];
  const ext = "." + file.originalname.split(".").pop().toLowerCase();
  
  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only STL, OBJ, and 3MF files are allowed."), false);
  }
};

// Configure multer with our storage and filters
const upload = multer({ 
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB file size limit
  }
});

// Your existing middleware setup
// ...

// Set up the file routes BEFORE your authenticated routes
// but AFTER Shopify webhook processing
setupFileRoutes(app, upload);

// All endpoints after this point will require an active session
// app.use("/api/*", shopify.validateAuthenticatedSession());

// ... rest of your server code ...