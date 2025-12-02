import "@shopify/shopify-app-remix/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-remix/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import prisma from "./db.server";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.January25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  future: {
    unstable_newEmbeddedAuthStrategy: true,
    removeRest: true,
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

// Add this to your shopify.server.js file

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
        metafield {
          key
          value
        }
      }
      userErrors {
        field
        message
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

export async function setupCartTransform(admin) {
  try {
    console.log('🔧 Setting up cart transform...');

    // Check if cart transform already exists
    const existingTransforms = await admin.graphql(GET_CART_TRANSFORMS);
    const existingData = await existingTransforms.json();
    
    const existingTransform = existingData.data.cartTransforms.nodes.find(
      (transform) => transform.functionHandle === 'cart-transformer'
    );

    // Delete existing transform if found (to recreate with fresh config)
    if (existingTransform) {
      console.log('🗑️ Removing existing cart transform...');
      await admin.graphql(CART_TRANSFORM_DELETE, {
        variables: {
          id: existingTransform.id
        }
      });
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
      console.error('❌ Cart transform creation errors:', result.data.cartTransformCreate.userErrors);
      throw new Error('Failed to create cart transform');
    }

    console.log('✅ Cart transform created successfully:', result.data.cartTransformCreate.cartTransform.id);
    return result.data.cartTransformCreate.cartTransform;

  } catch (error) {
    console.error('❌ Error setting up cart transform:', error);
    throw error;
  }
}

export default shopify;
export const apiVersion = ApiVersion.January25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
