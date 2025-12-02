import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

// This will hold our mock orders in memory (for testing only)
let mockOrders = [
  {
    id: "gid://shopify/Order/1000",
    orderNumber: "#3DP-001",
    customerName: "John Smith",
    customerEmail: "john@example.com",
    customerPhone: "+1-555-0123",
    fileName: "phone-case.stl",
    fileSize: "2.4 MB",
    fileId: "test-file-id-001", // Add this field
    totalPrice: 45.50,
    status: "Pending",
    createdAt: new Date().toISOString(),
    printSettings: {
      infill: "20%",
      wallThickness: "1.2mm",
      material: "PLA Red",
      printTime: "2.5 hrs",
      weight: "85g"
    }
  }
];

const sampleOrders = [
  {
    customerName: "Sarah Wilson",
    customerEmail: "sarah@example.com",
    fileName: "custom-bracket.stl",
    fileSize: "3.1 MB",
    totalPrice: 67.25,
    printSettings: {
      infill: "30%",
      wallThickness: "1.6mm",
      material: "PETG Clear", 
      printTime: "4.1 hrs",
      weight: "125g"
    }
  },
  {
    customerName: "Mike Johnson",
    customerEmail: "mike@example.com",
    fileName: "gear-assembly.stl",
    fileSize: "4.2 MB",
    totalPrice: 89.75,
    printSettings: {
      infill: "40%",
      wallThickness: "2.0mm",
      material: "ABS Black",
      printTime: "6.3 hrs", 
      weight: "180g"
    }
  },
  {
    customerName: "Emma Davis",
    customerEmail: "emma@example.com",
    fileName: "prototype-housing.stl",
    fileSize: "2.8 MB",
    totalPrice: 52.30,
    printSettings: {
      infill: "25%",
      wallThickness: "1.4mm",
      material: "PETG Black",
      printTime: "3.2 hrs",
      weight: "95g"
    }
  }
];

export async function loader({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    
    const stats = {
      total: mockOrders.length,
      pending: mockOrders.filter(o => o.status === "Pending").length,
      inProgress: mockOrders.filter(o => o.status === "In Progress").length,
      completed: mockOrders.filter(o => o.status === "Completed").length,
      totalRevenue: mockOrders.reduce((sum, order) => sum + order.totalPrice, 0).toFixed(2)
    };

    return json({
      success: true,
      orders: mockOrders,
      totalOrders: mockOrders.length,
      stats: stats
    });

  } catch (error) {
    console.error('Failed to load orders:', error);
    return json({ 
      error: error.message,
      orders: [],
      totalOrders: 0,
      stats: { total: 0, pending: 0, inProgress: 0, completed: 0, totalRevenue: "0.00" }
    }, { status: 500 });
  }
}

export async function action({ request }) {
  try {
    const method = request.method;
    const url = new URL(request.url);
    const pathname = url.pathname;
    
    if (method === 'POST') {
      // Handle creating a new mock test order
      const randomSample = sampleOrders[Math.floor(Math.random() * sampleOrders.length)];
      
      const newOrder = {
        id: `gid://shopify/Order/${1000 + mockOrders.length + 1}`,
        orderNumber: `#3DP-${String(mockOrders.length + 1).padStart(3, '0')}`,
        customerName: randomSample.customerName,
        customerEmail: randomSample.customerEmail,
        customerPhone: "+1-555-0" + (123 + mockOrders.length),
        fileName: randomSample.fileName,
        fileSize: randomSample.fileSize,
        totalPrice: randomSample.totalPrice,
        status: "Pending",
        createdAt: new Date().toISOString(),
        printSettings: randomSample.printSettings
      };

      mockOrders.push(newOrder);

      return json({ 
        success: true, 
        orderName: newOrder.orderNumber,
        message: `Test order ${newOrder.orderNumber} created successfully!`
      });
    }
    
    if (method === 'PUT') {
      const { orderId, status } = await request.json();
      
      const orderIndex = mockOrders.findIndex(order => order.id === orderId);
      if (orderIndex !== -1) {
        mockOrders[orderIndex].status = status;
        return json({ success: true, message: `Order updated to ${status}` });
      } else {
        return json({ error: 'Order not found' }, { status: 404 });
      }
    }
    
    if (method === 'DELETE') {
      const { orderId, permanentDelete } = await request.json();
      
      const orderIndex = mockOrders.findIndex(order => order.id === orderId);
      if (orderIndex !== -1) {
        if (permanentDelete) {
          // Actually remove the order from the array
          const deletedOrder = mockOrders.splice(orderIndex, 1)[0];
          console.log('🗑️ Permanently deleted order:', deletedOrder.orderNumber);
          return json({ 
            success: true, 
            message: `Order ${deletedOrder.orderNumber} permanently deleted` 
          });
        } else {
          // Just mark as cancelled
          mockOrders[orderIndex].status = "Cancelled";
          return json({ success: true, message: 'Order cancelled successfully' });
        }
      } else {
        return json({ error: 'Order not found' }, { status: 404 });
      }
    }

    return json({ error: 'Method not allowed' }, { status: 405 });

  } catch (error) {
    return json({ error: error.message }, { status: 500 });
  }
}