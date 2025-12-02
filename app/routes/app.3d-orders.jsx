import { useState, useCallback, useEffect } from "react";
import {
  Page,
  Card,
  TextField,
  Button,
  Text,
  FormLayout,
  BlockStack,
  InlineGrid,
  Box,
  Divider,
  useBreakpoints,
  ButtonGroup,
  EmptyState,
  IndexTable,
  Badge,
  useIndexResourceState,
  Modal,
  Frame,
  Toast,
  Banner,
  Spinner,
  Filters,
  Select
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useLoaderData, useFetcher } from "@remix-run/react";
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

// Loader to fetch orders for the admin page
export async function loader({ request }) {
  await authenticate.admin(request);
  
  // Get orders from our API endpoint
  const url = new URL(request.url);
  const params = new URLSearchParams();
  
  // Forward query parameters
  for (const [key, value] of url.searchParams.entries()) {
    params.set(key, value);
  }
  
  // Set default parameters if not provided
  if (!params.has('page')) params.set('page', '1');
  if (!params.has('limit')) params.set('limit', '10');
  
  // Use the admin endpoint to fetch orders
  const response = await fetch(`${url.origin}/api/admin/3d-print-orders?${params.toString()}`, {
    headers: {
      // Forward authentication headers
      cookie: request.headers.get("cookie") || "",
    }
  });
  
  const data = await response.json();
  
  return json(data);
}

export default function OrdersPage() {
  const data = useLoaderData();
  const fetcher = useFetcher();
  const { smUp } = useBreakpoints();
  
  // State
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [currentPage, setCurrentPage] = useState(data.currentPage || 1);
  const [isLoading, setIsLoading] = useState(false);
  
  // Show toast message
  const showToast = (message) => {
    setToastMessage(message);
    setToastActive(true);
  };
  
  const toggleToastActive = () => setToastActive(!toastActive);
  
  // Handle status change
  const handleStatusChange = useCallback(async (orderId, newStatus) => {
    fetcher.submit(
      { orderId, status: newStatus },
      { method: "put", action: "/api/admin/3d-print-orders" }
    );
    
    showToast(`Order status updated to ${newStatus}`);
  }, [fetcher]);
  
  // Handle file download
  const handleDownload = useCallback((order) => {
    if (!order.fileUrl && order.fileId) {
      // Construct fileUrl if not provided
      window.open(`/api/download/${order.id}/${order.fileId}`, "_blank");
      showToast("File download initiated");
    } else if (order.fileUrl) {
      window.open(order.fileUrl, "_blank");
      showToast("File download initiated");
    } else {
      showToast("No file available for download");
    }
  }, []);
  
  // View order details
  const handleViewDetails = useCallback((order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
  }, []);
  
  // Handle search and filter
  const handleSearchSubmit = useCallback(() => {
    setIsLoading(true);
    // Redirect to same page with search and filter params
    const url = new URL(window.location.href);
    
    if (searchValue) {
      url.searchParams.set('search', searchValue);
    } else {
      url.searchParams.delete('search');
    }
    
    if (statusFilter) {
      url.searchParams.set('status', statusFilter);
    } else {
      url.searchParams.delete('status');
    }
    
    // Reset to page 1 when searching/filtering
    url.searchParams.set('page', '1');
    
    window.location.href = url.toString();
  }, [searchValue, statusFilter]);
  
  // Handle pagination
  const handlePageChange = useCallback((newPage) => {
    setIsLoading(true);
    const url = new URL(window.location.href);
    url.searchParams.set('page', newPage.toString());
    window.location.href = url.toString();
  }, []);
  
  // Status badge helper
  const getStatusBadge = useCallback((status) => {
    switch (status) {
      case "New":
        return <Badge tone="info">New</Badge>;
      case "In Progress":
        return <Badge tone="attention">In Progress</Badge>;
      case "Completed":
        return <Badge tone="success">Completed</Badge>;
      case "Cancelled":
        return <Badge tone="critical">Cancelled</Badge>;
      default:
        return <Badge>Unknown</Badge>;
    }
  }, []);
  
  // Filter options
  const statusOptions = [
    { label: "All Statuses", value: "" },
    { label: "New", value: "New" },
    { label: "In Progress", value: "In Progress" },
    { label: "Completed", value: "Completed" },
    { label: "Cancelled", value: "Cancelled" }
  ];
  
  // Index table setup
  const resourceName = {
    singular: 'order',
    plural: 'orders',
  };

  const {
    selectedResources,
    allResourcesSelected,
    handleSelectionChange,
  } = useIndexResourceState(data.orders || []);

  // Toast markup
  const toastMarkup = toastActive ? (
    <Toast content={toastMessage} onDismiss={toggleToastActive} />
  ) : null;
  
  // Loading state
  if (!data || !data.orders) {
    return (
      <Frame>
        <Page>
          <TitleBar title="3D Print Orders" />
          <Card>
            <BlockStack gap="400" align="center">
              <Spinner size="large" />
              <Text variant="bodyMd" alignment="center">Loading orders...</Text>
            </BlockStack>
          </Card>
        </Page>
      </Frame>
    );
  }
  
  // Empty state
  const emptyStateMarkup = (
    <EmptyState
      heading="No 3D print orders yet"
      image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
    >
      <p>When customers place 3D print orders with uploaded files, they will appear here.</p>
    </EmptyState>
  );
  
  // Table row markup
  const rowMarkup = data.orders.map(
    (order, index) => (
      <IndexTable.Row
        id={order.id}
        key={order.id}
        selected={selectedResources.includes(order.id)}
        position={index}
      >
        <IndexTable.Cell>
          <Text variant="bodyMd" fontWeight="bold">
            {order.orderNumber}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>{order.customerName}</IndexTable.Cell>
        <IndexTable.Cell>{order.customerEmail}</IndexTable.Cell>
        <IndexTable.Cell>{new Date(order.createdAt).toLocaleString()}</IndexTable.Cell>
        <IndexTable.Cell>${parseFloat(order.totalPrice).toFixed(2)}</IndexTable.Cell>
        <IndexTable.Cell>
          {getStatusBadge(order.status)}
        </IndexTable.Cell>
        <IndexTable.Cell>
          <ButtonGroup>
            <Button size="micro" onClick={() => handleViewDetails(order)}>
              View Details
            </Button>
            <Button size="micro" onClick={() => handleDownload(order)}>
              Download File
            </Button>
            {order.status === "New" && (
              <Button
                size="micro"
                tone="success"
                onClick={() => handleStatusChange(order.id, "In Progress")}
              >
                Start Print
              </Button>
            )}
            {order.status === "In Progress" && (
              <Button
                size="micro"
                tone="success"
                onClick={() => handleStatusChange(order.id, "Completed")}
              >
                Complete
              </Button>
            )}
          </ButtonGroup>
        </IndexTable.Cell>
      </IndexTable.Row>
    ),
  );

  return (
    <Frame>
      <Page title="3D Print Orders">
        <TitleBar title="3D Print Orders" />
        
        {toastMarkup}
        
        <BlockStack gap={{ xs: "800", sm: "400" }}>
          {/* Filters Section */}
          <Card>
            <BlockStack gap="400">
              <InlineGrid columns={{ xs: "1fr", md: "1fr 1fr auto" }} gap="400">
                <TextField
                  label="Search orders"
                  value={searchValue}
                  onChange={setSearchValue}
                  placeholder="Order #, customer name, or email"
                  clearButton
                  onClearButtonClick={() => setSearchValue("")}
                />
                
                <Select
                  label="Status"
                  options={statusOptions}
                  value={statusFilter}
                  onChange={setStatusFilter}
                />
                
                <div style={{ alignSelf: "flex-end" }}>
                  <Button primary onClick={handleSearchSubmit}>
                    Search
                  </Button>
                </div>
              </InlineGrid>
            </BlockStack>
          </Card>
          
          {smUp ? <Divider /> : null}
          
          {/* Orders Table Section */}
          <Card>
            <BlockStack gap="400">
              {data.orders && data.orders.length > 0 ? (
                <IndexTable
                  resourceName={resourceName}
                  itemCount={data.orders.length}
                  selectedItemsCount={
                    allResourcesSelected ? 'All' : selectedResources.length
                  }
                  onSelectionChange={handleSelectionChange}
                  headings={[
                    { title: 'Order #' },
                    { title: 'Customer' },
                    { title: 'Email' },
                    { title: 'Date' },
                    { title: 'Price' },
                    { title: 'Status' },
                    { title: 'Actions' },
                  ]}
                >
                  {rowMarkup}
                </IndexTable>
              ) : (
                emptyStateMarkup
              )}
              
              {/* Pagination */}
              {data.totalPages > 1 && (
                <Box padding="400" textAlign="center">
                  <ButtonGroup>
                    <Button
                      disabled={currentPage <= 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                    >
                      Previous
                    </Button>
                    <Text variant="bodyMd" as="span">
                      Page {currentPage} of {data.totalPages}
                    </Text>
                    <Button
                      disabled={currentPage >= data.totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                    >
                      Next
                    </Button>
                  </ButtonGroup>
                </Box>
              )}
            </BlockStack>
          </Card>
        </BlockStack>
        
        {/* Order Details Modal */}
        <Modal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={selectedOrder ? `Order: ${selectedOrder.orderNumber}` : "Order Details"}
          primaryAction={{
            content: "Close",
            onAction: () => setIsModalOpen(false)
          }}
        >
          {selectedOrder && (
            <Modal.Section>
              <BlockStack gap="400">
                <Banner title="Customer Information">
                  <p><strong>Name:</strong> {selectedOrder.customerName}</p>
                  <p><strong>Email:</strong> {selectedOrder.customerEmail}</p>
                  <p><strong>Phone:</strong> {selectedOrder.customerPhone || "N/A"}</p>
                  <p><strong>Order Date:</strong> {new Date(selectedOrder.createdAt).toLocaleString()}</p>
                  <p><strong>Status:</strong> {getStatusBadge(selectedOrder.status)}</p>
                </Banner>
                
                <Banner title="Print Settings">
                  {selectedOrder.printSettings ? (
                    <>
                      <p><strong>Infill:</strong> {selectedOrder.printSettings.infill || "N/A"}</p>
                      <p><strong>Wall Thickness:</strong> {selectedOrder.printSettings.wallThickness || "N/A"}</p>
                      <p><strong>Material:</strong> {selectedOrder.printSettings.material || "N/A"}</p>
                      <p><strong>Print Time:</strong> {selectedOrder.printSettings.printTime || "N/A"}</p>
                      <p><strong>Weight:</strong> {selectedOrder.printSettings.weight || "N/A"}</p>
                    </>
                  ) : (
                    <p>No print settings available</p>
                  )}
                </Banner>
                
                <Banner title="File Information">
                  <p><strong>File Name:</strong> {selectedOrder.fileName || "Unknown"}</p>
                  <div style={{ marginTop: '10px' }}>
                    <Button onClick={() => handleDownload(selectedOrder)}>
                      Download File
                    </Button>
                  </div>
                </Banner>
                
                <Banner title="Order Management">
                  <ButtonGroup>
                    {selectedOrder.status === "New" && (
                      <Button
                        primary
                        onClick={() => {
                          handleStatusChange(selectedOrder.id, "In Progress");
                          setIsModalOpen(false);
                        }}
                      >
                        Start Print
                      </Button>
                    )}
                    
                    {selectedOrder.status === "In Progress" && (
                      <Button
                        primary
                        onClick={() => {
                          handleStatusChange(selectedOrder.id, "Completed");
                          setIsModalOpen(false);
                        }}
                      >
                        Mark Completed
                      </Button>
                    )}
                    
                    {(selectedOrder.status === "New" || selectedOrder.status === "In Progress") && (
                      <Button
                        tone="critical"
                        onClick={() => {
                          handleStatusChange(selectedOrder.id, "Cancelled");
                          setIsModalOpen(false);
                        }}
                      >
                        Cancel Order
                      </Button>
                    )}
                  </ButtonGroup>
                </Banner>
              </BlockStack>
            </Modal.Section>
          )}
        </Modal>
      </Page>
    </Frame>
  );
}