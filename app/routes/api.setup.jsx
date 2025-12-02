import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

const CART_TRANSFORM_CREATE = `
  mutation cartTransformCreate($functionHandle: String!, $metafields: [CartTransformCreateMetafieldInput!]!) {
    cartTransformCreate(
      functionHandle: $functionHandle
      blockOnFailure: false
      metafields: $metafields
    ) {
      cartTransform {
        id
        functionHandle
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
        functionHandle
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

export async function action({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    
    console.log('🔧 Setting up cart transform...');

    // Check if cart transform already exists
    const existingTransforms = await admin.graphql(GET_CART_TRANSFORMS);
    const existingData = await existingTransforms.json();
    
    const existingTransform = existingData.data.cartTransforms.nodes.find(
      (transform) => transform.functionHandle === 'cart-transformer'
    );

    // Delete existing if found
    if (existingTransform) {
      console.log('🗑️ Removing existing cart transform...');
      await admin.graphql(CART_TRANSFORM_DELETE, {
        variables: { id: existingTransform.id }
      });
    }

    // Create cart transform with default configuration
    const defaultConfig = {
      addOnPrice: "25.00",
      bundleTitle: "Custom 3D Print"
    };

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
        success: false, 
        errors: result.data.cartTransformCreate.userErrors 
      }, { status: 400 });
    }

    console.log('✅ Cart transform created successfully');
    
    return json({ 
      success: true,
      transformId: result.data.cartTransformCreate.cartTransform.id
    });

  } catch (error) {
    console.error('❌ Setup error:', error);
    return json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}