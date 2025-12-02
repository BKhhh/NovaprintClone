import { json } from "@remix-run/node";
import { useActionData, Form, useFetcher } from "@remix-run/react";
import { Page, Layout, Card, Button, BlockStack, Box, Link, InlineStack, Banner, Badge, Divider, InlineGrid, Text, useBreakpoints, Frame, Toast, ButtonGroup } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { useState, useEffect } from "react";

// REPLACE THIS SECTION - GraphQL queries (put right after imports)
const CART_TRANSFORM_CREATE = `
  mutation cartTransformCreate($functionHandle: String!, $metafields: [CartTransformCreateMetafieldInput!]!) {
    cartTransformCreate(
      functionHandle: $functionHandle
      blockOnFailure: false
      metafields: $metafields
    ) {
      cartTransform {
        id
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const GET_CART_TRANSFORMS = `
  query {
    cartTransforms(first: 10) {
      nodes {
        id
      }
    }
  }
`;

const CART_TRANSFORM_DELETE = `
  mutation cartTransformDelete($id: ID!) {
    cartTransformDelete(id: $id) {
      deletedId
      userErrors {
        field
        message
      }
    }
  }
`;

export async function loader({ request }) {
  await authenticate.admin(request);
  return json({});
}

export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const actionType = formData.get("actionType");

  // Handle Cart Transform Setup
  if (actionType === "setupCartTransform") {
    try {
      console.log('🔧 Setting up cart transform...');

      // Check if cart transform already exists
      const existingTransforms = await admin.graphql(GET_CART_TRANSFORMS);
      const existingData = await existingTransforms.json();
      
      // UPDATED: Delete all existing cart transforms
      if (existingData.data.cartTransforms.nodes.length > 0) {
        console.log('🗑️ Removing existing cart transforms...');
        for (const transform of existingData.data.cartTransforms.nodes) {
          await admin.graphql(CART_TRANSFORM_DELETE, {
            variables: { id: transform.id }
          });
        }
      }

      // Create cart transform with default configuration
      const defaultConfig = {
        addOnPrice: "25.00",
        bundleTitle: "Custom 3D Print"
      };

      console.log('✨ Creating cart transform with config:', defaultConfig);

      const response = await admin.graphql(CART_TRANSFORM_CREATE, {
        variables: {
          functionHandle: 'cart-transformer',
          metafields: [
            {
              namespace: '$app:cart-transforms',
              key: 'functions-configurations',
              type: 'json',
              value: JSON.stringify(defaultConfig)
            }
          ]
        }
      });

      const result = await response.json();

      if (result.data.cartTransformCreate.userErrors.length > 0) {
        console.error('❌ Errors:', result.data.cartTransformCreate.userErrors);
        return json({ 
          cartTransformSuccess: false, 
          cartTransformError: result.data.cartTransformCreate.userErrors[0].message
        });
      }

      console.log('✅ Cart transform created successfully');
      
      return json({ 
        cartTransformSuccess: true,
        cartTransformMessage: 'Cart transform setup completed! Custom pricing is now active.'
      });

    } catch (error) {
      console.error('❌ Cart transform setup error:', error);
      return json({ 
        cartTransformSuccess: false, 
        cartTransformError: error.message 
      });
    }
  }

  // ... rest of your product creation code stays the same

  // Handle Product Creation
  try {
    // Step 1: Create the product with tag and product type
    const createResponse = await admin.graphql(`
      mutation {
        productCreate(input: { 
          title: "Custom 3D Print",
          status: ACTIVE,
          productType: "Custom 3D Print",
          tags: ["3d-printable"]
        }) {
          product {
            id
            title
            status
            productType
            tags
          }
          userErrors {
            field
            message
          }
        }
      }
    `);

    const createData = await createResponse.json();
    
    if (createData.data.productCreate.userErrors.length > 0) {
      return json({ error: createData.data.productCreate.userErrors[0].message });
    }

    const productId = createData.data.productCreate.product.id;

    // Step 2: Get ALL publications
    const publicationsResponse = await admin.graphql(`
      query {
        publications(first: 20) {
          edges {
            node {
              id
              name
            }
          }
        }
      }
    `);

    const publicationsData = await publicationsResponse.json();
    
    const allPublications = publicationsData.data.publications.edges.map(edge => ({
      publicationId: edge.node.id
    }));

    if (allPublications.length === 0) {
      return json({ 
        success: true, 
        product: createData.data.productCreate.product,
        warning: "Product created but no publications found"
      });
    }

    // Step 3: Publish to ALL sales channels
    const publishResponse = await admin.graphql(`
      mutation publishToAllChannels($id: ID!, $input: [ProductPublicationInput!]!) {
        productPublish(id: $id, input: $input) {
          product {
            id
            title
          }
          userErrors {
            field
            message
          }
        }
      }
    `, {
      variables: {
        id: productId,
        input: allPublications
      }
    });

    const publishData = await publishResponse.json();
    
    if (publishData.data.productPublish.userErrors.length > 0) {
      return json({ 
        success: true, 
        product: createData.data.productCreate.product,
        warning: `Product created but publishing failed: ${publishData.data.productPublish.userErrors[0].message}`
      });
    }

    const publishedChannels = publicationsData.data.publications.edges.map(edge => edge.node.name);

    return json({ 
      success: true, 
      product: createData.data.productCreate.product,
      published: true,
      publishedChannels: publishedChannels,
      totalChannels: publishedChannels.length
    });

  } catch (error) {
    console.error('Product creation error:', error);
    return json({ error: error.message });
  }
}

export default function Index() {
  const actionData = useActionData();
  const { smUp } = useBreakpoints();
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (message) => {
    setToastMessage(message);
    setToastActive(true);
  };

  const toggleToastActive = () => setToastActive(!toastActive);

  useEffect(() => {
    if (actionData?.success) {
      showToast("Product created successfully!");
    } else if (actionData?.error) {
      showToast("Error: " + actionData.error);
    } else if (actionData?.cartTransformSuccess) {
      showToast("Cart transform setup completed!");
    } else if (actionData?.cartTransformError) {
      showToast("Cart transform error: " + actionData.cartTransformError);
    }
  }, [actionData]);

  const toastMarkup = toastActive ? (
    <Toast content={toastMessage} onDismiss={toggleToastActive} />
  ) : null;

  return (
    <Frame>
      <Page>
        <TitleBar title="3D Print Customizer" />
        
        <BlockStack gap={{ xs: "800", sm: "400" }}>

          {/* Success Banner */}
          {actionData?.success && (
            <Banner 
              status="success" 
              title="Product Created Successfully!"
            >
              <BlockStack gap="200">
                <p>Product: {actionData.product.title}</p>
                <p>Status: {actionData.product.status}</p>
                {actionData.published && (
                  <p>Published to Online Store successfully!</p>
                )}
              </BlockStack>
            </Banner>
          )}

          {/* Cart Transform Success Banner */}
          {actionData?.cartTransformSuccess && (
            <Banner 
              status="success" 
              title="Cart Transform Setup Complete!"
            >
              <p>{actionData.cartTransformMessage}</p>
            </Banner>
          )}

          {/* Warning Banner */}
          {actionData?.warning && (
            <Banner 
              status="warning" 
              title="Warning"
            >
              <p>{actionData.warning}</p>
            </Banner>
          )}

          {/* Error Banner */}
          {actionData?.error && (
            <Banner 
              status="critical" 
              title="Product Creation Failed"
            >
              <p>{actionData.error}</p>
            </Banner>
          )}

          {/* Cart Transform Error Banner */}
          {actionData?.cartTransformError && (
            <Banner 
              status="critical" 
              title="Cart Transform Setup Failed"
            >
              <p>{actionData.cartTransformError}</p>
            </Banner>
          )}

          {/* Main Product Creation Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h2" variant="headingLg">
                  Product Setup
                </Text>
                <Text as="p" variant="bodyMd">
                  Create your "Custom 3D Print" product and publish it to the online store.
                </Text>
              </BlockStack>
            </Box>
            
            <Card roundedAbove="sm">
              <BlockStack gap="500">
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd">
                    Create Product
                  </Text>
                  
                  <Form method="post">
                    <Button submit primary>
                      Auto-Create Product
                    </Button>
                  </Form>
                </BlockStack>

                <Divider />

                {/* NEW: Cart Transform Setup */}
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd">
                    Cart Transform Setup
                  </Text>
                  <Text variant="bodyMd" as="p" tone="subdued">
                    Required for custom pricing to work. Run this after installing the app or if pricing isn't working.
                  </Text>
                  
                  <Form method="post">
                    <input type="hidden" name="actionType" value="setupCartTransform" />
                    <Button submit>
                      Setup Cart Transform
                    </Button>
                  </Form>
                </BlockStack>
              </BlockStack>
            </Card>
          </InlineGrid>

          {smUp ? <Divider /> : null}

          {/* Configuration Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h2" variant="headingLg">
                  Configuration
                </Text>
                <Text as="p" variant="bodyMd">
                  Configure your printing parameters, filament types, and manage incoming orders.
                </Text>
              </BlockStack>
            </Box>
            
            <Card roundedAbove="sm">
              <BlockStack gap="500">
                
                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    Printing Settings
                  </Text>
                  <Text variant="bodyMd" as="p">
                    Set up your printing parameters, filament types, and pricing structure.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/setup" removeUnderline>
                      <Button>Configure Settings</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>

                <Divider />

                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    Order Management
                  </Text>
                  <Text variant="bodyMd" as="p">
                    Monitor and manage incoming 3D printing orders from customers.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/view-order" removeUnderline>
                      <Button outline>View Orders</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>

                <Divider />

                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    Theme Customization
                  </Text>
                  <Text variant="bodyMd" as="p">
                    Manually add the 3D customizer UI block to your product page theme for the complete experience.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/help" removeUnderline>
                      <Button outline>View Instructions</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>
                
              </BlockStack>
            </Card>
          </InlineGrid>

          {smUp ? <Divider /> : null}

          {/* Additional Features Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h2" variant="headingLg">
                  Additional Features
                </Text>
                <Text as="p" variant="bodyMd">
                  Advanced features and tools for your 3D printing business.
                </Text>
              </BlockStack>
            </Box>
            
            <Card roundedAbove="sm">
              <BlockStack gap="500">
                
                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    File Management
                  </Text>
                  <Text variant="bodyMd" as="p">
                    Manage uploaded STL files and customer designs.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/files" removeUnderline>
                      <Button>Manage Files</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>

                <Divider />

                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    Analytics & Reports
                  </Text>
                  <Text variant="bodyMd" as="p">
                    View detailed analytics and generate reports for your 3D printing business.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/analytics" removeUnderline>
                      <Button outline>View Analytics</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>

                <Divider />

                <BlockStack gap="400">
                  <Text as="h3" variant="headingMd">
                    Customer Communication
                  </Text>
                  <Text variant="bodyMd" as="p">
                    Manage customer communications and order status updates.
                  </Text>
                  <InlineStack gap="200">
                    <Link url="/app/communications" removeUnderline>
                      <Button outline>Messages</Button>
                    </Link>
                  </InlineStack>
                </BlockStack>
                
              </BlockStack>
            </Card>
          </InlineGrid>

          {/* Status Overview Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h2" variant="headingLg">
                  Status Overview
                </Text>
                <Text as="p" variant="bodyMd">
                  Quick overview of your 3D printing app setup status.
                </Text>
              </BlockStack>
            </Box>
            
            <Card roundedAbove="sm">
              <BlockStack gap="400">
                
                <Text as="h3" variant="headingMd">
                  Setup Status
                </Text>
                
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd">Overall Status:</Text>
                    <Text variant="bodyMd" fontWeight="semibold">
                      {actionData?.success ? 'Ready' : 'Setup Required'}
                    </Text>
                  </InlineStack>
                  
                  <InlineStack align="space-between">
                    <Text variant="bodyMd">Product Created:</Text>
                    <Badge tone={actionData?.success ? 'success' : 'critical'}>
                      {actionData?.success ? 'Yes' : 'No'}
                    </Badge>
                  </InlineStack>
                  
                  <InlineStack align="space-between">
                    <Text variant="bodyMd">Published to Store:</Text>
                    <Badge tone={actionData?.published ? 'success' : 'critical'}>
                      {actionData?.published ? 'Yes' : 'No'}
                    </Badge>
                  </InlineStack>

                  <InlineStack align="space-between">
                    <Text variant="bodyMd">Cart Transform Active:</Text>
                    <Badge tone={actionData?.cartTransformSuccess ? 'success' : 'attention'}>
                      {actionData?.cartTransformSuccess ? 'Yes' : 'Unknown'}
                    </Badge>
                  </InlineStack>
                </BlockStack>

                {!actionData?.success && (
                  <Box padding="400" background="bg-surface-attention-subdued" borderRadius="200">
                    <Text variant="bodyMd">
                      Complete the product setup above to start accepting 3D printing orders.
                    </Text>
                  </Box>
                )}

                {actionData?.success && (
                  <Box padding="400" background="bg-surface-success-subdued" borderRadius="200">
                    <Text variant="bodyMd">
                      Setup complete! Your customers can now find and order custom 3D prints.
                    </Text>
                  </Box>
                )}
                
              </BlockStack>
            </Card>
          </InlineGrid>

        </BlockStack>

        {toastMarkup}
      </Page>
    </Frame>
  );
}