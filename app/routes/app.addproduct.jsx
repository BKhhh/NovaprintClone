// app/routes/app.add-product.jsx
import { json } from "@remix-run/node";
import { useActionData, useLoaderData, Form } from "@remix-run/react";
import { 
  Page, 
  Layout, 
  Card, 
  Button, 
  Text, 
  Banner, 
  Frame, 
  Toast, 
  Box, 
  BlockStack, 
  DataTable,
  FormLayout,
  TextField,
  Modal,
  EmptyState
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { useState, useCallback, useEffect } from "react";

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  
  try {
    // Get all cart transforms
    const transformsResponse = await admin.graphql(`
      query {
        cartTransforms(first: 20) {
          edges {
            node {
              id
              metafields(first: 5) {
                edges {
                  node {
                    namespace
                    key
                    value
                  }
                }
              }
            }
          }
        }
      }
    `);
    
    const transformsData = await transformsResponse.json();
    
    // Extract all variant IDs
    const variantIds = [];
    const transformsById = {};
    
    transformsData.data.cartTransforms.edges.forEach(edge => {
      const transform = edge.node;
      const configMetafield = transform.metafields.edges.find(
        metaEdge => metaEdge.node.namespace === "$app:cart-transforms" && 
                   metaEdge.node.key === "functions-configurations"
      );
      
      if (configMetafield) {
        try {
          const config = JSON.parse(configMetafield.node.value);
          if (config.transforms && Array.isArray(config.transforms)) {
            config.transforms.forEach(t => {
              if (t.targetVariant) {
                variantIds.push(t.targetVariant);
                transformsById[t.targetVariant] = {
                  transformId: transform.id,
                  bundleTitle: t.bundleTitle,
                  addOnPrice: t.addOnPrice
                };
              }
            });
          }
        } catch (e) {
          console.error('Error parsing transform config:', e);
        }
      }
    });
    
    let products = [];
    
    if (variantIds.length > 0) {
      // Get product info for these variants
      const productsResponse = await admin.graphql(`
        query {
          nodes(ids: ${JSON.stringify(variantIds)}) {
            ... on ProductVariant {
              id
              title
              price
              product {
                id
                title
                status
              }
            }
          }
        }
      `);
      
      const productsData = await productsResponse.json();
      
      // Format product data
      const productsById = {};
      
      productsData.data.nodes.forEach(node => {
        if (node && node.product) {
          const transformInfo = transformsById[node.id];
          
          if (!productsById[node.product.id]) {
            productsById[node.product.id] = {
              id: node.product.id,
              title: node.product.title,
              status: node.product.status,
              variantId: node.id,
              price: node.price,
              transformId: transformInfo?.transformId
            };
          }
        }
      });
      
      products = Object.values(productsById);
    }
    
    return json({ products });
  } catch (error) {
    console.error('Error in loader:', error);
    return json({ products: [], error: error.message });
  }
}


export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const action = formData.get("action");
  
  try {
    if (action === "create_product") {
      const title = formData.get("title") || "Custom 3D Print";
      const price = formData.get("price") || "25.00";
      
      // Step 1: Create the product
      const createResponse = await admin.graphql(`
        mutation {
          productCreate(input: { 
            title: "${title}",
            status: ACTIVE
          }) {
            product {
              id
              title
              status
              variants(first: 1) {
                edges {
                  node {
                    id
                    price
                  }
                }
              }
            }
            userErrors {
              field
              message
            }
          }
        }
      `);

      const createData = await createResponse.json();
      console.log("Product creation response:", JSON.stringify(createData));
      
      if (createData.data.productCreate.userErrors.length > 0) {
        return json({ error: createData.data.productCreate.userErrors[0].message });
      }

      const product = createData.data.productCreate.product;
      const variantId = product.variants.edges[0].node.id;
      
      // Since we don't have a query to get the functionId, let's try hardcoding it
      // This is a placeholder - you'll need to replace this with the actual ID from your app
      // One way to get this ID is to look at network requests in the browser when you 
      // successfully create a cart transform in another part of your app
      
      const functionId = "gid://shopify/CartTransformFunction/YOUR_FUNCTION_ID";
      
      // For now, let's return just the product and a message to complete later
      return json({
        success: true,
        product: product,
        message: "Product created. Please complete cart transform setup manually.",
        note: "To automate cart transform creation, you'll need to update the functionId in the action function."
      });
      
      /* Uncomment and update once you have the function ID
      
      // Create cart transform with the function ID
      const transformConfig = {
        transforms: [
          {
            targetVariant: variantId,
            addOnPrice: price,
            bundleTitle: title
          }
        ]
      };
      
      const transformResponse = await admin.graphql(`
        mutation cartTransformCreate($input: CartTransformCreateInput!) {
          cartTransformCreate(input: $input) {
            cartTransform {
              id
            }
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          input: {
            functionId: functionId,
            blockOnFailure: false,
            metafields: [
              {
                namespace: "$app:cart-transforms",
                key: "functions-configurations",
                type: "json",
                value: JSON.stringify(transformConfig)
              }
            ]
          }
        }
      });
      
      const transformData = await transformResponse.json();
      console.log("Transform creation response:", JSON.stringify(transformData));
      
      if (transformData.data.cartTransformCreate.userErrors.length > 0) {
        return json({ 
          warning: transformData.data.cartTransformCreate.userErrors[0].message,
          product: product
        });
      }
      
      return json({ 
        success: true, 
        product: product,
        transformId: transformData.data.cartTransformCreate.cartTransform.id,
        message: "Product created successfully!"
      });
      */
    } 
    else if (action === "remove_transform") {
      const transformId = formData.get("transformId");
      
      if (!transformId) {
        return json({ error: "Transform ID is required" });
      }
      
      const response = await admin.graphql(`
        mutation cartTransformDelete($id: ID!) {
          cartTransformDelete(id: $id) {
            deletedId
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          id: transformId
        }
      });
      
      const data = await response.json();
      
      if (data.data.cartTransformDelete.userErrors.length > 0) {
        return json({ error: data.data.cartTransformDelete.userErrors[0].message });
      }
      
      return json({ 
        success: true, 
        message: "Cart transform removed successfully" 
      });
    }
    
    return json({ error: "Unknown action" });
  } catch (error) {
    console.error('Action error:', error);
    return json({ error: error.message || "An unknown error occurred" });
  }
}

export default function AddProduct() {
  const loaderData = useLoaderData();
  const actionData = useActionData();
  
  const [products, setProducts] = useState(loaderData?.products || []);
  const [createModalActive, setCreateModalActive] = useState(false);
  const [deleteModalActive, setDeleteModalActive] = useState(false);
  const [selectedTransform, setSelectedTransform] = useState(null);
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  
  const [productTitle, setProductTitle] = useState("Custom 3D Print");
  const [productPrice, setProductPrice] = useState("25.00");
  
  // Handle action results
  useEffect(() => {
    if (actionData?.success) {
      setToastMessage(actionData.message || "Operation completed successfully");
      setToastActive(true);
      
      // Refresh products list if we have new data
      if (actionData.product) {
        const newProduct = {
          id: actionData.product.id,
          title: actionData.product.title,
          status: "ACTIVE",
          variantId: actionData.product.variants?.edges[0]?.node?.id,
          price: actionData.product.price,
          transformId: actionData.transformId
        };
        
        setProducts(prev => [...prev, newProduct]);
      }
    } 
    else if (actionData?.error) {
      setToastMessage(`Error: ${actionData.error}`);
      setToastActive(true);
    }
    else if (actionData?.warning) {
      setToastMessage(`Warning: ${actionData.warning}`);
      setToastActive(true);
    }
  }, [actionData]);
  
  const toggleCreateModal = useCallback(() => 
    setCreateModalActive(!createModalActive), [createModalActive]);
  
  const handleRemoveTransform = useCallback((transformId, productTitle) => {
    setSelectedTransform({ id: transformId, title: productTitle });
    setDeleteModalActive(true);
  }, []);
  
  const toggleToast = useCallback(() => setToastActive(false), []);
  
  // Format table rows
  const rows = products.map(product => [
    product.title,
    `$${parseFloat(product.price || 0).toFixed(2)}`,
    product.status === "ACTIVE" ? "Published" : "Draft",
    <Button
      size="slim"
      url={`/admin/products/${product.id.split('/').pop()}`}
      external
    >
      View
    </Button>,
    <Button 
      size="slim"
      onClick={() => handleRemoveTransform(product.transformId, product.title)}
      destructive
    >
      Remove
    </Button>
  ]);
  
  return (
    <Frame>
      <TitleBar title="3D Print Products" />
      
      <Page
        title="Manage 3D Print Products"
        subtitle="Create and manage products with 3D print customization"
        primaryAction={{
          content: "Create New Product",
          onAction: toggleCreateModal
        }}
      >
        {loaderData.error && (
          <Layout.Section>
            <Banner status="critical" title="Error loading products">
              <p>{loaderData.error}</p>
            </Banner>
          </Layout.Section>
        )}
        
        <Layout>
          <Layout.Section>
            <Card>
              <Box padding="4">
                <BlockStack gap="4">
                  <Text variant="headingMd" as="h2">3D Print Products</Text>
                  <Text as="p">
                    Products configured with cart transforms for the 3D Print Customizer.
                  </Text>
                </BlockStack>
              </Box>
              
              {products.length > 0 ? (
                <DataTable
                  columnContentTypes={[
                    'text',
                    'text',
                    'text',
                    'text',
                    'text'
                  ]}
                  headings={[
                    'Product',
                    'Base Price',
                    'Status',
                    'Admin',
                    'Actions'
                  ]}
                  rows={rows}
                />
              ) : (
                <Box padding="4">
                  <EmptyState
                    heading="No products yet"
                    image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                  >
                    <p>Create your first 3D print product to get started.</p>
                  </EmptyState>
                </Box>
              )}
            </Card>
          </Layout.Section>
          
          <Layout.Section>
            <Card>
              <Box padding="4">
                <BlockStack gap="4">
                  <Text variant="headingMd" as="h2">How it works</Text>
                  <Text as="p">
                    Products created here are automatically configured with a cart transform function 
                    that allows dynamic pricing based on customer selections in the 3D Print Customizer.
                  </Text>
                  <Text as="p">
                    When a customer uploads a 3D model and selects printing options, the app calculates
                    a custom price based on material, infill, and other parameters.
                  </Text>
                </BlockStack>
              </Box>
            </Card>
          </Layout.Section>
        </Layout>
        
        {/* Create Product Modal */}
        <Modal
          open={createModalActive}
          onClose={toggleCreateModal}
          title="Create 3D Print Product"
          primaryAction={{
            content: 'Create Product',
            onAction: () => {
              const form = document.createElement('form');
              form.method = 'post';
              
              const actionInput = document.createElement('input');
              actionInput.name = 'action';
              actionInput.value = 'create_product';
              
              const titleInput = document.createElement('input');
              titleInput.name = 'title';
              titleInput.value = productTitle;
              
              const priceInput = document.createElement('input');
              priceInput.name = 'price';
              priceInput.value = productPrice;
              
              form.appendChild(actionInput);
              form.appendChild(titleInput);
              form.appendChild(priceInput);
              
              document.body.appendChild(form);
              form.submit();
              document.body.removeChild(form);
              
              setCreateModalActive(false);
            }
          }}
          secondaryActions={[
            {
              content: 'Cancel',
              onAction: toggleCreateModal,
            },
          ]}
        >
          <Modal.Section>
            <BlockStack gap="4">
              <Text as="p">Create a new product for 3D printing services with cart transform already configured.</Text>
              
              <FormLayout>
                <TextField 
                  label="Product Title"
                  value={productTitle}
                  onChange={setProductTitle}
                  autoComplete="off"
                />
                
                <TextField 
                  label="Default Price"
                  value={productPrice}
                  onChange={setProductPrice}
                  type="number"
                  prefix="$"
                  autoComplete="off"
                />
              </FormLayout>
            </BlockStack>
          </Modal.Section>
        </Modal>
        
        {/* Remove Transform Modal */}
        <Modal
          open={deleteModalActive}
          onClose={() => setDeleteModalActive(false)}
          title="Remove Cart Transform"
          primaryAction={{
            content: 'Remove',
            onAction: () => {
              const form = document.createElement('form');
              form.method = 'post';
              
              const actionInput = document.createElement('input');
              actionInput.name = 'action';
              actionInput.value = 'remove_transform';
              
              const transformIdInput = document.createElement('input');
              transformIdInput.name = 'transformId';
              transformIdInput.value = selectedTransform.id;
              
              form.appendChild(actionInput);
              form.appendChild(transformIdInput);
              
              document.body.appendChild(form);
              form.submit();
              document.body.removeChild(form);
              
              setDeleteModalActive(false);
            },
            destructive: true
          }}
          secondaryActions={[
            {
              content: 'Cancel',
              onAction: () => setDeleteModalActive(false),
            },
          ]}
        >
          <Modal.Section>
            <BlockStack gap="4">
              <Text as="p">
                Are you sure you want to remove the cart transform from{" "}
                <strong>{selectedTransform?.title}</strong>?
              </Text>
              <Text as="p">
                This will not delete the product, but it will disable the custom pricing functionality.
              </Text>
            </BlockStack>
          </Modal.Section>
        </Modal>
        
        {toastActive && (
          <Toast content={toastMessage} onDismiss={toggleToast} />
        )}
      </Page>
    </Frame>
  );
}