// app/utils/product-service.js
/**
 * Creates a new product for 3D printing services with cart transform
 */
export async function createProduct(admin, { title, price, shop }) {
  // Step 1: Create the product
  const CREATE_PRODUCT = `
    mutation productCreate($input: ProductInput!) {
      productCreate(input: $input) {
        product {
          id
          title
          handle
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
  `;

  const productInput = {
    title,
    productType: "3D Printing",
    vendor: "Custom 3D Prints",
    descriptionHtml: "<p>Custom 3D printing service. Upload your 3D file and customize print settings.</p>",
    variants: [{ price }],
    status: "ACTIVE"
  };

  const productResponse = await admin.graphql(CREATE_PRODUCT, {
    variables: { input: productInput }
  });

  const productData = await productResponse.json();
  
  if (productData.data.productCreate.userErrors.length > 0) {
    throw new Error(productData.data.productCreate.userErrors[0].message);
  }

  const product = productData.data.productCreate.product;
  const variantId = product.variants.edges[0].node.id;

  // Step 2: Create cart transform for the product
  const CREATE_CART_TRANSFORM = `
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
  `;

  const transformInput = {
    functionHandle: "cart-transformer",
    metafields: [
      {
        namespace: "$app:cart-transforms",
        key: "functions-configurations",
        type: "json",
        value: JSON.stringify({
          transforms: [
            {
              targetVariant: variantId,
              addOnPrice: price,
              bundleTitle: title
            }
          ]
        })
      }
    ]
  };

  const transformResponse = await admin.graphql(CREATE_CART_TRANSFORM, {
    variables: { input: transformInput }
  });

  const transformData = await transformResponse.json();
  
  if (transformData.data.cartTransformCreate.userErrors.length > 0) {
    throw new Error(transformData.data.cartTransformCreate.userErrors[0].message);
  }

  const transformId = transformData.data.cartTransformCreate.cartTransform.id;

  return {
    product,
    transform: {
      id: transformId
    }
  };
}

/**
 * Gets all products with 3D printing cart transforms
 */
export async function getCustomProducts(admin) {
  // First, get the cart transform configurations
  const GET_TRANSFORMS = `
    query {
      cartTransforms(first: 50) {
        edges {
          node {
            id
            metafields(first: 10) {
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
  `;

  const transformsResponse = await admin.graphql(GET_TRANSFORMS);
  const transformsData = await transformsResponse.json();
  
  // Extract all variant IDs from transforms
  const variantIds = [];
  const transforms = transformsData.data.cartTransforms.edges;
  
  transforms.forEach(edge => {
    const metafields = edge.node.metafields.edges;
    metafields.forEach(metafield => {
      if (
        metafield.node.namespace === "$app:cart-transforms" && 
        metafield.node.key === "functions-configurations"
      ) {
        try {
          const config = JSON.parse(metafield.node.value);
          if (config.transforms && Array.isArray(config.transforms)) {
            config.transforms.forEach(transform => {
              if (transform.targetVariant) {
                variantIds.push(transform.targetVariant);
              }
            });
          }
        } catch (e) {
          console.error('Error parsing transform config:', e);
        }
      }
    });
  });
  
  if (variantIds.length === 0) {
    return [];
  }
  
  // Now get products for these variants
  const GET_PRODUCTS = `
    query($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on ProductVariant {
          id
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
        }
      }
    }
  `;
  
  const productsResponse = await admin.graphql(GET_PRODUCTS, {
    variables: { ids: variantIds }
  });
  
  const productsData = await productsResponse.json();
  
  // Extract products and deduplicate them
  const productsMap = {};
  productsData.data.nodes.forEach(node => {
    if (node && node.product) {
      productsMap[node.product.id] = {
        id: node.product.id,
        title: node.product.title,
        status: node.product.status,
        variants: node.product.variants.edges.map(edge => ({
          id: edge.node.id,
          price: edge.node.price
        }))
      };
    }
  });
  
  return Object.values(productsMap);
}

/**
 * Removes cart transform from a product
 */
export async function removeTransformFromProduct(admin, productId) {
  // First, get all transforms to find the one for this product
  const GET_TRANSFORMS = `
    query {
      cartTransforms(first: 50) {
        edges {
          node {
            id
            metafields(first: 10) {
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
  `;
  
  const transformsResponse = await admin.graphql(GET_TRANSFORMS);
  const transformsData = await transformsResponse.json();
  
  // Get product variants to match against transforms
  const GET_PRODUCT_VARIANTS = `
    query($id: ID!) {
      product(id: $id) {
        id
        variants(first: 50) {
          edges {
            node {
              id
            }
          }
        }
      }
    }
  `;
  
  const variantsResponse = await admin.graphql(GET_PRODUCT_VARIANTS, {
    variables: { id: productId }
  });
  
  const variantsData = await variantsResponse.json();
  
  if (!variantsData.data.product) {
    throw new Error("Product not found");
  }
  
  const variantIds = variantsData.data.product.variants.edges.map(edge => edge.node.id);
  
  // Find transforms that target this product's variants
  const transformsToRemove = [];
  transformsData.data.cartTransforms.edges.forEach(edge => {
    const metafields = edge.node.metafields.edges;
    metafields.forEach(metafield => {
      if (
        metafield.node.namespace === "$app:cart-transforms" && 
        metafield.node.key === "functions-configurations"
      ) {
        try {
          const config = JSON.parse(metafield.node.value);
          if (config.transforms && Array.isArray(config.transforms)) {
            const matchingTransform = config.transforms.find(transform => 
              variantIds.includes(transform.targetVariant)
            );
            
            if (matchingTransform) {
              transformsToRemove.push(edge.node.id);
            }
          }
        } catch (e) {
          console.error('Error parsing transform config:', e);
        }
      }
    });
  });
  
  if (transformsToRemove.length === 0) {
    throw new Error("No transforms found for this product");
  }
  
  // Delete the transforms
  const DELETE_TRANSFORM = `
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
  
  const deleteResults = await Promise.all(
    transformsToRemove.map(transformId => 
      admin.graphql(DELETE_TRANSFORM, {
        variables: { id: transformId }
      })
    )
  );
  
  // Check for errors
  const errors = [];
  for (const response of deleteResults) {
    const data = await response.json();
    if (data.data.cartTransformDelete.userErrors.length > 0) {
      errors.push(data.data.cartTransformDelete.userErrors[0].message);
    }
  }
  
  if (errors.length > 0) {
    throw new Error(`Error removing transforms: ${errors.join(', ')}`);
  }
  
  return { success: true };
}