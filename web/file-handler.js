import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

// In-memory database for storing file and order information
// In a production app, you would use a proper database like MongoDB or PostgreSQL
const fileDb = {
  files: [],
  orders: []
};

/**
 * Sets up all routes related to file handling
 * @param {Express} app - Express app instance
 * @param {Multer} upload - Configured multer middleware
 */
export function setupFileRoutes(app, upload) {
  // Set up API endpoint for file upload
  app.post("/api/upload", upload.single("file"), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Generate a secure token for this file
      const fileToken = uuidv4();
      
      // Add file to our "database"
      const fileRecord = {
        id: uuidv4(),
        originalName: req.file.originalname,
        storagePath: req.file.path,
        filename: req.file.filename,
        size: req.file.size,
        uploadDate: new Date().toISOString(),
        token: fileToken
      };
      
      fileDb.files.push(fileRecord);

      // Return file info and token to the client
      res.status(200).json({
        success: true,
        fileInfo: {
          id: fileRecord.id,
          originalName: fileRecord.originalName,
          filename: fileRecord.filename,
          size: fileRecord.size,
          fileToken: fileToken
        }
      });
    } catch (error) {
      console.error("File upload error:", error);
      res.status(500).json({ error: "File upload failed", details: error.message });
    }
  });

  // API endpoint for creating order with uploaded file
  app.post("/api/orders", (req, res) => {
    try {
      const { customerInfo, printSettings, totalPrice, priceBreakdown, fileInfo } = req.body;

      if (!fileInfo || !fileInfo.fileToken) {
        return res.status(400).json({ error: "No file information provided" });
      }

      // Find the file record using the token
      const fileRecord = fileDb.files.find(file => file.token === fileInfo.fileToken);
      
      if (!fileRecord) {
        return res.status(404).json({ error: "File not found. Please upload the file again." });
      }

      // Create a new order record
      const orderId = uuidv4();
      const newOrder = {
        id: orderId,
        customerName: customerInfo?.name || "Anonymous",
        customerEmail: customerInfo?.email || "N/A",
        customerPhone: customerInfo?.phone || "N/A",
        printSettings: printSettings || {},
        totalPrice: totalPrice || "0.00",
        priceBreakdown: priceBreakdown || {},
        fileId: fileRecord.id,
        fileName: fileRecord.originalName,
        status: "New",
        createdAt: new Date().toISOString()
      };

      // Save to our "database"
      fileDb.orders.push(newOrder);

      res.status(200).json({
        success: true,
        order: newOrder
      });
    } catch (error) {
      console.error("Order creation error:", error);
      res.status(500).json({ error: "Failed to create order", details: error.message });
    }
  });

  // API endpoint to get orders (admin)
  app.get("/api/admin/3d-print-orders", (req, res) => {
    try {
      // Extract query parameters (for pagination, search, etc.)
      const { page = 1, limit = 10, search, status, dateFilter } = req.query;
      
      // Convert to numbers
      const pageNum = parseInt(page, 10);
      const limitNum = parseInt(limit, 10);
      
      // Filter orders based on search query, status, etc.
      let filteredOrders = [...fileDb.orders];
      
      if (search) {
        const searchLower = search.toLowerCase();
        filteredOrders = filteredOrders.filter(order => 
          (order.customerName && order.customerName.toLowerCase().includes(searchLower)) ||
          (order.customerEmail && order.customerEmail.toLowerCase().includes(searchLower)) ||
          (order.id && order.id.toLowerCase().includes(searchLower))
        );
      }
      
      if (status && status !== "All") {
        filteredOrders = filteredOrders.filter(order => order.status === status);
      }
      
      // Apply date filter
      if (dateFilter && dateFilter !== "All") {
        const now = new Date();
        let dateLimit;
        
        if (dateFilter === "Today") {
          dateLimit = new Date(now.setHours(0, 0, 0, 0));
        } else if (dateFilter === "This Week") {
          dateLimit = new Date(now.setDate(now.getDate() - 7));
        } else if (dateFilter === "This Month") {
          dateLimit = new Date(now.setMonth(now.getMonth() - 1));
        }
        
        filteredOrders = filteredOrders.filter(order => {
          const orderDate = new Date(order.createdAt);
          return orderDate >= dateLimit;
        });
      }
      
      // Sort orders by date (newest first)
      filteredOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      // Calculate pagination
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = pageNum * limitNum;
      const paginatedOrders = filteredOrders.slice(startIndex, endIndex);
      
      // Add download URLs to each order
      const ordersWithUrls = paginatedOrders.map(order => {
        // Find the associated file
        const file = fileDb.files.find(f => f.id === order.fileId);
        
        return {
          ...order,
          fileUrl: file ? `/api/download/${order.id}/${file.token}` : null
        };
      });
      
      res.status(200).json({
        success: true,
        orders: ordersWithUrls,
        totalOrders: filteredOrders.length,
        totalPages: Math.ceil(filteredOrders.length / limitNum),
        currentPage: pageNum
      });
    } catch (error) {
      console.error("Error fetching orders:", error);
      res.status(500).json({ error: "Failed to fetch orders", details: error.message });
    }
  });

  // API endpoint to update order status
  app.put("/api/admin/3d-print-orders/status", (req, res) => {
    try {
      const { orderId, status } = req.body;
      
      if (!orderId || !status) {
        return res.status(400).json({ error: "Order ID and status are required" });
      }
      
      // Find the order in our "database"
      const orderIndex = fileDb.orders.findIndex(order => order.id === orderId);
      
      if (orderIndex === -1) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Update order status
      fileDb.orders[orderIndex].status = status;
      
      res.status(200).json({
        success: true,
        order: fileDb.orders[orderIndex]
      });
    } catch (error) {
      console.error("Status update error:", error);
      res.status(500).json({ error: "Failed to update status", details: error.message });
    }
  });

  // API endpoint for bulk operations (status update, delete)
  app.put("/api/admin/3d-print-orders/bulk-status", (req, res) => {
    try {
      const { orderIds, status } = req.body;
      
      if (!orderIds || !Array.isArray(orderIds) || !status) {
        return res.status(400).json({ error: "Order IDs array and status are required" });
      }
      
      // Update each order's status
      const updatedOrders = [];
      
      orderIds.forEach(orderId => {
        const orderIndex = fileDb.orders.findIndex(order => order.id === orderId);
        
        if (orderIndex !== -1) {
          fileDb.orders[orderIndex].status = status;
          updatedOrders.push(fileDb.orders[orderIndex]);
        }
      });
      
      res.status(200).json({
        success: true,
        updatedCount: updatedOrders.length,
        orders: updatedOrders
      });
    } catch (error) {
      console.error("Bulk status update error:", error);
      res.status(500).json({ error: "Failed to update statuses", details: error.message });
    }
  });

  // API endpoint to delete an order
  app.delete("/api/admin/3d-print-orders/delete", (req, res) => {
    try {
      const { orderId } = req.body;
      
      if (!orderId) {
        return res.status(400).json({ error: "Order ID is required" });
      }
      
      // Find the order in our "database"
      const orderIndex = fileDb.orders.findIndex(order => order.id === orderId);
      
      if (orderIndex === -1) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Get the order to access file ID
      const order = fileDb.orders[orderIndex];
      
      // Find the file record
      const fileRecord = fileDb.files.find(file => file.id === order.fileId);
      
      // Delete the file if it exists
      if (fileRecord && fileRecord.storagePath && fs.existsSync(fileRecord.storagePath)) {
        fs.unlinkSync(fileRecord.storagePath);
        
        // Also remove from file DB
        const fileIndex = fileDb.files.findIndex(file => file.id === order.fileId);
        if (fileIndex !== -1) {
          fileDb.files.splice(fileIndex, 1);
        }
      }
      
      // Remove the order from the "database"
      fileDb.orders.splice(orderIndex, 1);
      
      res.status(200).json({
        success: true,
        message: "Order deleted successfully"
      });
    } catch (error) {
      console.error("Order deletion error:", error);
      res.status(500).json({ error: "Failed to delete order", details: error.message });
    }
  });

  // API endpoint to download a file
  app.get("/api/download/:orderId/:fileToken", (req, res) => {
    try {
      const { orderId, fileToken } = req.params;
      
      if (!orderId || !fileToken) {
        return res.status(400).json({ error: "Order ID and file token are required" });
      }
      
      // Find the order
      const order = fileDb.orders.find(order => order.id === orderId);
      
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Find the file
      const file = fileDb.files.find(file => file.id === order.fileId && file.token === fileToken);
      
      if (!file) {
        return res.status(404).json({ error: "File not found or invalid token" });
      }
      
      // Check if file exists on disk
      if (!file.storagePath || !fs.existsSync(file.storagePath)) {
        return res.status(404).json({ error: "File not found on server" });
      }
      
      // Set content disposition header for download
      res.setHeader("Content-Disposition", `attachment; filename="${file.originalName}"`);
      
      // Determine content type based on file extension
      const ext = path.extname(file.originalName).toLowerCase();
      let contentType = "application/octet-stream"; // Default
      
      switch (ext) {
        case ".stl":
          contentType = "application/vnd.ms-pki.stl";
          break;
        case ".obj":
          contentType = "application/x-tgif";
          break;
        case ".3mf":
          contentType = "application/vnd.ms-package.3dmanufacturing-3dmodel+xml";
          break;
      }
      
      res.setHeader("Content-Type", contentType);
      
      // Stream the file to the client
      const fileStream = fs.createReadStream(file.storagePath);
      fileStream.pipe(res);
    } catch (error) {
      console.error("File download error:", error);
      res.status(500).json({ error: "Failed to download file", details: error.message });
    }
  });

  // Add a sample order (for testing)
  app.post("/api/admin/3d-print-orders/sample", (req, res) => {
    try {
      const fileId = uuidv4();
      const fileToken = uuidv4();
      
      // Create sample file record
      const sampleFile = {
        id: fileId,
        originalName: "sample_cube.stl",
        storagePath: null, // No actual file on disk
        filename: "sample_cube.stl",
        size: 12345,
        uploadDate: new Date().toISOString(),
        token: fileToken
      };
      
      // Create sample order
      const orderId = uuidv4();
      const sampleOrder = {
        id: orderId,
        customerName: "Sample Customer",
        customerEmail: "sample@example.com",
        customerPhone: "555-123-4567",
        printSettings: {
          infill: "20%",
          wallThickness: "1.2mm",
          material: "PLA Premium - Blue",
          printTime: "3.5 hours",
          weight: "120g"
        },
        totalPrice: "45.75",
        priceBreakdown: {
          basePrice: "10.00",
          infillCost: "1.00",
          wallCost: "3.00",
          timeCost: "17.50",
          filamentCost: "14.25"
        },
        fileId: fileId,
        fileName: "sample_cube.stl",
        status: "New",
        createdAt: new Date().toISOString()
      };
      
      // Add to our "database"
      fileDb.files.push(sampleFile);
      fileDb.orders.push(sampleOrder);
      
      res.status(200).json({
        success: true,
        order: sampleOrder
      });
    } catch (error) {
      console.error("Sample order creation error:", error);
      res.status(500).json({ error: "Failed to create sample order", details: error.message });
    }
  });
}

// Export the fileDb for access in other modules
export { fileDb };