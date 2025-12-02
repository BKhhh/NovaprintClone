import { json } from "@remix-run/node";
import { useLoaderData, useFetcher } from "@remix-run/react";
import { useState, useEffect } from "react";
import {
  Page,
  Layout,
  Card,
  Text,
  IndexTable,
  Button,
  BlockStack,
  EmptyState,
  Frame,
  Badge,
  ButtonGroup,
  Toast,
  InlineStack,
  Box,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { unlink, rename, access, mkdir } from "fs/promises";
import { constants } from "fs";
import { existsSync } from "fs";
import path from "path";

const TEMP_DIR = path.join(process.cwd(), "uploads", "3d-files", "temp");
const COMPLETED_DIR = path.join(process.cwd(), "uploads", "3d-files", "completed");

// --- BACKEND LOADER ---
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);

  console.log("🔍 Fetching orders...");
  console.log("🔑 Current scopes:", session.scope);

  // Updated query to include product tags
  const orderQuery = `#graphql
    query getOrders {
      orders(first: 50, reverse: true) {
        nodes {
          id
          name
          createdAt
          displayFinancialStatus
          displayFulfillmentStatus
          closed
          tags
          totalPriceSet {
            shopMoney {
              amount
            }
          }
          lineItems(first: 10) {
            nodes {
              id
              title
              image { url }
              product {
                id
                tags
              }
              customAttributes {
                key
                value
              }
            }
          }
        }
      }
    }
  `;

  try {
    const orderRes = await admin.graphql(orderQuery);
    const orderData = await orderRes.json();

    if (orderData.errors) {
      console.error("❌ GraphQL Errors:", JSON.stringify(orderData.errors, null, 2));
      return json({ 
        orders: [], 
        stats: { 
          total: 0, 
          pending: 0, 
          inProgress: 0, 
          completed: 0, 
          cancelled: 0,
          totalRevenue: "0.00" 
        },
        error: "GraphQL errors occurred"
      });
    }
    
    const rawOrders = orderData.data?.orders?.nodes || [];
    console.log("📊 Total orders found:", rawOrders.length);

    // Filter orders to only include those with 3d-printable products
    const printOrders = rawOrders.filter(order => {
      const has3DPrintableProduct = order.lineItems.nodes.some(item => {
        const productTags = item.product?.tags || [];
        return productTags.includes("3d-printable") || productTags.includes("3d-print");
      });
      
      if (has3DPrintableProduct) {
        console.log(`  ✅ Order ${order.name} contains 3D printable product`);
      }
      
      return has3DPrintableProduct;
    });

    console.log("📊 Orders with 3D printable products:", printOrders.length);

    if (printOrders.length > 0) {
      console.log("🔍 First 3D print order sample:", JSON.stringify(printOrders[0], null, 2));
    }

    // Format orders with file data
    const formattedOrders = printOrders.map(order => {
      console.log(`\n📝 Processing order: ${order.name}`);
      
      // Find the 3D print item (has file attributes)
      const printItem = order.lineItems.nodes.find(item => {
        const hasFileAttr = item.customAttributes.some(a => 
          a.key === "_file_id" || 
          a.key === "_saved_file_name" || 
          a.key === "_is_3d_print" ||
          a.key === "Attached File"
        );
        
        if (hasFileAttr) {
          console.log(`  ✅ Found 3D print item: ${item.title}`);
        }
        
        return hasFileAttr;
      });

      let fileData = null;
      let printSettings = null;

      if (printItem) {
        const savedFileName = printItem.customAttributes.find(a => a.key === "_saved_file_name")?.value;
        const originalFileName = printItem.customAttributes.find(a => a.key === "_file_name")?.value;
        const fileId = printItem.customAttributes.find(a => a.key === "_file_id")?.value;
        const fileSize = printItem.customAttributes.find(a => a.key === "_file_size")?.value;
        const fileFormat = printItem.customAttributes.find(a => a.key === "_file_format")?.value;
        
        fileData = {
          savedFileName: savedFileName || null,
          originalFileName: originalFileName || "Unknown File",
          fileId: fileId || null,
          size: fileSize ? (parseInt(fileSize) / 1024 / 1024).toFixed(2) + ' MB' : 'Unknown',
          format: fileFormat || 'N/A'
        };
        
        const infill = printItem.customAttributes.find(a => a.key === "Infill Density")?.value || "N/A";
        const material = printItem.customAttributes.find(a => a.key === "Material")?.value || "N/A";
        const time = printItem.customAttributes.find(a => a.key === "Print Time")?.value || "N/A";
        const weight = printItem.customAttributes.find(a => a.key === "Weight")?.value || "N/A";
        
        printSettings = { infill, material, printTime: time, weight };
      } else {
        console.log(`  ⚠️ No file attributes found (might be manual 3D print order)`);
      }

      // Determine app-specific status using tags
      let appStatus = "Pending";
      const orderTags = order.tags || [];

      if (order.closed) {
        appStatus = "Cancelled";
      } else if (orderTags.includes("3d-print-completed") || order.displayFulfillmentStatus === "FULFILLED") {
        appStatus = "Completed";
      } else if (orderTags.includes("3d-print-in-progress")) {
        appStatus = "In Progress";
      }

      console.log(`  📌 Order status: ${appStatus} (tags: ${orderTags.join(", ")})`);

      return {
        id: order.id,
        orderNumber: order.name,
        createdAt: order.createdAt,
        totalPrice: order.totalPriceSet?.shopMoney?.amount || "0.00",
        status: appStatus, 
        financialStatus: order.displayFinancialStatus,
        fileName: fileData?.originalFileName || "No File",
        savedFileName: fileData?.savedFileName || null,
        fileId: fileData?.fileId || null,
        fileSize: fileData?.size || "",
        fileFormat: fileData?.format || "",
        printSettings: printSettings
      };
    });

    console.log("\n✅ Formatted 3D print orders:", formattedOrders.length);
    console.log("📊 Orders with files:", formattedOrders.filter(o => o.savedFileName).length);

    // Calculate stats (exclude cancelled orders from revenue)
    const stats = {
      total: formattedOrders.length,
      pending: formattedOrders.filter(o => o.status === "Pending").length,
      inProgress: formattedOrders.filter(o => o.status === "In Progress").length,
      completed: formattedOrders.filter(o => o.status === "Completed").length,
      cancelled: formattedOrders.filter(o => o.status === "Cancelled").length,
      // Revenue excludes cancelled orders
      totalRevenue: formattedOrders
        .filter(o => o.status !== "Cancelled")
        .reduce((sum, o) => sum + parseFloat(o.totalPrice), 0)
        .toFixed(2)
    };

    return json({ orders: formattedOrders, stats });

  } catch (error) {
    console.error("❌ Loader Error:", error);
    return json({ 
      orders: [], 
      stats: { 
        total: 0, 
        pending: 0, 
        inProgress: 0, 
        completed: 0, 
        cancelled: 0,
        totalRevenue: "0.00" 
      },
      error: error.message 
    });
  }
}

// --- ACTION HANDLER ---
export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  
  const formData = await request.formData();
  const actionType = formData.get("actionType");
  const orderId = formData.get("orderId");
  const savedFileName = formData.get("savedFileName");

  console.log("📝 Action request:", { actionType, orderId, savedFileName });

  // Helper function to ensure completed directory exists
  async function ensureCompletedDir() {
    if (!existsSync(COMPLETED_DIR)) {
      await mkdir(COMPLETED_DIR, { recursive: true });
      console.log("✅ Created completed directory");
    }
  }

  // Helper function to delete file
  async function deleteFile(fileName) {
    if (!fileName) return { success: false, error: "No file name provided" };

    const sanitizedFileName = path.basename(fileName);
    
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
        return { success: false, error: "File not found" };
      }
    }

    console.log(`🔍 File found in ${foundIn}:`, filePath);

    try {
      await unlink(filePath);
      console.log("✅ File deleted:", sanitizedFileName);
      return { success: true, fileName: sanitizedFileName, location: foundIn };
    } catch (error) {
      console.error("❌ Error deleting file:", error);
      return { success: false, error: error.message };
    }
  }

  // Helper function to move file
  async function moveFile(fileName) {
    if (!fileName) return { success: false, error: "No file name provided" };

    await ensureCompletedDir();

    const sanitizedFileName = path.basename(fileName);
    const sourcePath = path.join(TEMP_DIR, sanitizedFileName);
    const destPath = path.join(COMPLETED_DIR, sanitizedFileName);

    try {
      await access(sourcePath, constants.F_OK);
      console.log("✅ Source file exists");
    } catch {
      console.error("❌ Source file not found");
      return { success: false, error: "File not found in temp directory" };
    }

    try {
      await rename(sourcePath, destPath);
      console.log("✅ File moved to completed:", sanitizedFileName);
      return { success: true, newPath: destPath };
    } catch (error) {
      console.error("❌ Error moving file:", error);
      return { success: false, error: error.message };
    }
  }

  try {
    switch (actionType) {
      case "startOrder":
        const updateStartMutation = `#graphql
          mutation orderUpdate($input: OrderInput!) {
            orderUpdate(input: $input) {
              order {
                id
                tags
              }
              userErrors {
                field
                message
              }
            }
          }
        `;

        const startResponse = await admin.graphql(updateStartMutation, {
          variables: {
            input: {
              id: orderId,
              tags: ["3d-print-in-progress"]
            }
          }
        });

        const startData = await startResponse.json();
        console.log("✅ Order tagged as in-progress:", startData);

        if (startData.data?.orderUpdate?.userErrors?.length > 0) {
          console.error("Errors updating order:", startData.data.orderUpdate.userErrors);
        }

        return json({ success: true, message: "Order marked as in progress" });

      case "completeOrder":
        if (savedFileName) {
          const moveResult = await moveFile(savedFileName);
          if (!moveResult.success) {
            console.error("Failed to move file:", moveResult.error);
          } else {
            console.log("✅ File moved to completed directory");
          }
        }

        const updateCompleteMutation = `#graphql
          mutation orderUpdate($input: OrderInput!) {
            orderUpdate(input: $input) {
              order {
                id
                tags
              }
              userErrors {
                field
                message
              }
            }
          }
        `;

        const completeResponse = await admin.graphql(updateCompleteMutation, {
          variables: {
            input: {
              id: orderId,
              tags: ["3d-print-completed"]
            }
          }
        });

        const completeData = await completeResponse.json();
        console.log("✅ Order tagged as completed:", completeData);

        if (completeData.data?.orderUpdate?.userErrors?.length > 0) {
          console.error("Errors updating order:", completeData.data.orderUpdate.userErrors);
        }

        return json({ success: true, message: "Order completed and file archived" });

      case "deleteOrder":
        if (savedFileName) {
          const deleteResult = await deleteFile(savedFileName);
          if (deleteResult.success) {
            console.log("✅ File deleted successfully");
          } else {
            console.error("Failed to delete file:", deleteResult.error);
          }
        }

        const cancelMutation = `#graphql
          mutation orderClose($input: OrderCloseInput!) {
            orderClose(input: $input) {
              order {
                id
                closed
              }
              userErrors {
                field
                message
              }
            }
          }
        `;

        const cancelResponse = await admin.graphql(cancelMutation, {
          variables: {
            input: {
              id: orderId
            }
          }
        });

        const cancelData = await cancelResponse.json();
        console.log("✅ Order closed:", cancelData);

        if (cancelData.data?.orderClose?.userErrors?.length > 0) {
          console.error("Errors closing order:", cancelData.data.orderClose.userErrors);
        }

        return json({ success: true, message: "Order cancelled and file deleted" });

      default:
        return json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("❌ Action error:", error);
    return json({ error: error.message }, { status: 500 });
  }
}

// --- FRONTEND COMPONENT ---
export default function ViewOrdersPage() {
  const loaderData = useLoaderData();
  const { 
    orders = [], 
    stats = { 
      total: 0, 
      pending: 0, 
      inProgress: 0, 
      completed: 0, 
      cancelled: 0,
      totalRevenue: "0.00" 
    } 
  } = loaderData || {};
  
  const fetcher = useFetcher();
  
  const [currentOrders, setOrders] = useState(orders);
  const [currentStats, setStats] = useState(stats);
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  
  useEffect(() => {
    if (orders) setOrders(orders);
    if (stats) setStats(stats);
  }, [orders, stats]);

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.success) {
        setToastMessage(fetcher.data.message || 'Action completed successfully');
        setToastActive(true);
        
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else if (fetcher.data.error) {
        setToastMessage(`Error: ${fetcher.data.error}`);
        setToastActive(true);
      }
    }
  }, [fetcher.state, fetcher.data]);

  // Filter orders based on toggle (hide cancelled by default)
  const displayOrders = showCancelled 
    ? currentOrders 
    : currentOrders.filter(o => o.status !== "Cancelled");

  const downloadFile = async (savedFileName, originalFileName) => {
    if (!savedFileName) {
      setToastMessage('No file available for this order');
      setToastActive(true);
      return;
    }
    
    console.log("📥 Downloading file:", { savedFileName, originalFileName });
    
    try {
      setToastMessage('Preparing download...');
      setToastActive(true);
      
      const downloadUrl = `/api/admin/download-file?file=${encodeURIComponent(savedFileName)}`;
      
      const response = await fetch(downloadUrl, {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Download failed' }));
        throw new Error(errorData.error || `Download failed: ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = originalFileName || savedFileName;
      document.body.appendChild(link);
      link.click();
      
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      
      setToastMessage(`Downloaded: ${originalFileName}`);
      setToastActive(true);
      
    } catch (error) {
      console.error('Download error:', error);
      setToastMessage(`Download failed: ${error.message}`);
      setToastActive(true);
    }
  };

  const updateOrderStatus = async (orderId, newStatus, savedFileName) => {
    console.log("📝 Updating order status:", { orderId, newStatus, savedFileName });
    
    let actionType;
    if (newStatus === "In Progress") {
      actionType = "startOrder";
    } else if (newStatus === "Completed") {
      actionType = "completeOrder";
    }
    
    if (!actionType) return;
    
    try {
      setToastMessage(`Updating order to ${newStatus}...`);
      setToastActive(true);
      
      const formData = new FormData();
      formData.append('actionType', actionType);
      formData.append('orderId', orderId);
      formData.append('savedFileName', savedFileName || '');
      
      fetcher.submit(formData, { method: 'post' });
      
    } catch (error) {
      console.error("⚠️ Error updating order:", error);
      setToastMessage(`Failed to update order: ${error.message}`);
      setToastActive(true);
    }
  };

  const deleteOrder = async (orderId, orderNumber, savedFileName) => {
    if (!confirm(`⚠️ Delete order ${orderNumber}?\n\nThis will:\n- Cancel the order in Shopify\n- Delete the uploaded file\n\nThis action cannot be undone.`)) {
      return;
    }
    
    try {
      setToastMessage(`Deleting order ${orderNumber}...`);
      setToastActive(true);
      
      const formData = new FormData();
      formData.append('actionType', 'deleteOrder');
      formData.append('orderId', orderId);
      formData.append('savedFileName', savedFileName || '');
      
      fetcher.submit(formData, { method: 'post' });
      
    } catch (error) {
      console.error('Delete error:', error);
      setToastMessage(`Failed to delete order: ${error.message}`);
      setToastActive(true);
    }
  };

  const getStatusBadgeProps = (status) => {
    switch (status?.toLowerCase()) {
      case "pending": return { tone: "attention" };
      case "in progress": return { tone: "info" };
      case "completed": return { tone: "success" };
      case "cancelled": return { tone: "critical" };
      default: return {};
    }
  };

  const resourceName = { singular: 'order', plural: 'orders' };

  const rowMarkup = displayOrders.map((order, index) => (
    <IndexTable.Row key={order.id} position={index}>
      <IndexTable.Cell>
        <Text variant="bodyMd" fontWeight="semibold">{order.orderNumber}</Text>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <Text variant="bodyMd">{new Date(order.createdAt).toLocaleDateString()}</Text>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <BlockStack gap="100">
          <Text variant="bodyMd">{order.fileName}</Text>
          {order.fileSize && (
            <Text variant="bodySm" tone="subdued">{order.fileSize} • {order.fileFormat}</Text>
          )}
        </BlockStack>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <BlockStack gap="100">
          {order.printSettings ? (
            <>
              <Text variant="bodySm">Infill: {order.printSettings.infill}</Text>
              <Text variant="bodySm">Mat: {order.printSettings.material}</Text>
              <Text variant="bodySm">Time: {order.printSettings.printTime}</Text>
            </>
          ) : (
            <Text variant="bodySm" tone="subdued">--</Text>
          )}
        </BlockStack>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <Text variant="bodyMd" fontWeight="semibold">${order.totalPrice}</Text>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <Badge {...getStatusBadgeProps(order.status)}>{order.status}</Badge>
      </IndexTable.Cell>
      
      <IndexTable.Cell>
        <ButtonGroup>
          <Button
            size="micro"
            variant="primary"
            onClick={() => downloadFile(order.savedFileName, order.fileName)}
            disabled={!order.savedFileName}
          >
            Download
          </Button>
          <Button
            size="micro"
            tone="success"
            onClick={() => updateOrderStatus(order.id, "In Progress", order.savedFileName)}
            disabled={order.status !== "Pending"}
          >
            Start
          </Button>
          <Button
            size="micro"
            onClick={() => updateOrderStatus(order.id, "Completed", order.savedFileName)}
            disabled={order.status === "Completed" || order.status === "Cancelled"}
          >
            Complete
          </Button>
          <Button
            size="micro"
            tone="critical"
            onClick={() => deleteOrder(order.id, order.orderNumber, order.savedFileName)}
            disabled={order.status === "Cancelled"}
          >
            Delete
          </Button>
        </ButtonGroup>
      </IndexTable.Cell>
    </IndexTable.Row>
  ));

  const emptyStateMarkup = (
    <EmptyState
      heading={showCancelled ? "No 3D print orders found" : "No active 3D print orders"}
      image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
      action={{
        content: showCancelled ? 'Refresh Orders' : 'Show Cancelled Orders',
        onAction: () => showCancelled ? window.location.reload() : setShowCancelled(true),
      }}
    >
      <p>
        {showCancelled 
          ? "3D print orders will appear here when customers place orders with uploaded files."
          : "No active orders. Click above to show cancelled orders."}
      </p>
    </EmptyState>
  );

  return (
    <Frame>
      <Page fullWidth>
        <TitleBar title="3D Print Orders" />
        
        <Layout>
          {/* Stats Cards */}
          <Layout.Section>
            <InlineStack gap="400" align="start" wrap={false}>
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">Total Orders</Text>
                  <Text variant="heading2xl" as="p">{currentStats.total}</Text>
                </BlockStack>
              </Card>
              
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">Pending</Text>
                  <Text variant="heading2xl" as="p" tone="caution">{currentStats.pending}</Text>
                </BlockStack>
              </Card>
              
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">In Progress</Text>
                  <Text variant="heading2xl" as="p" tone="info">{currentStats.inProgress}</Text>
                </BlockStack>
              </Card>
              
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">Completed</Text>
                  <Text variant="heading2xl" as="p" tone="success">{currentStats.completed}</Text>
                </BlockStack>
              </Card>

              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">Cancelled</Text>
                  <Text variant="heading2xl" as="p" tone="critical">{currentStats.cancelled}</Text>
                </BlockStack>
              </Card>
              
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">Revenue</Text>
                  <Text variant="heading2xl" as="p" tone="success">${currentStats.totalRevenue}</Text>
                  <Text variant="bodySm" tone="subdued">(excl. cancelled)</Text>
                </BlockStack>
              </Card>
            </InlineStack>
          </Layout.Section>

          {/* Orders Table */}
          <Layout.Section>
            <Card padding="0">
              <Box padding="400">
                <InlineStack align="space-between">
                  <Text variant="headingLg">Order Management</Text>
                  <InlineStack gap="200">
                    <Button 
                      onClick={() => setShowCancelled(!showCancelled)}
                      size="slim"
                    >
                      {showCancelled ? "Hide Cancelled" : "Show Cancelled"}
                    </Button>
                    <Button onClick={() => window.location.reload()}>Refresh</Button>
                  </InlineStack>
                </InlineStack>
              </Box>
              
              {displayOrders.length === 0 ? emptyStateMarkup : (
                <IndexTable
                  resourceName={resourceName}
                  itemCount={displayOrders.length}
                  headings={[
                    { title: 'Order #' },
                    { title: 'Date' },
                    { title: 'File' },
                    { title: 'Settings' },
                    { title: 'Total' },
                    { title: 'Status' },
                    { title: 'Actions' },
                  ]}
                  selectable={false}
                >
                  {rowMarkup}
                </IndexTable>
              )}
            </Card>
          </Layout.Section>
        </Layout>
        
        {toastActive && (
          <Toast 
            content={toastMessage} 
            onDismiss={() => setToastActive(false)} 
          />
        )}
      </Page>
    </Frame>
  );
}