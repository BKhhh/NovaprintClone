import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const { admin } = await authenticate.admin(request);
    
    const CREATE_METAFIELD_DEFINITION = `
      mutation metafieldDefinitionCreate($definition: MetafieldDefinitionInput!) {
        metafieldDefinitionCreate(definition: $definition) {
          createdDefinition {
            id
            namespace
            key
            name
            type {
              name
            }
            access {
              storefront
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const results = {};

    // Create definition for printing parameters
    const parametersDefinition = {
      namespace: "printing_app",
      key: "parameters",
      name: "Printing Parameters",
      description: "Configuration for 3D printing pricing",
      ownerType: "SHOP",
      type: "json",
      access: {
        storefront: "PUBLIC_READ"
      }
    };

    const parametersResponse = await admin.graphql(CREATE_METAFIELD_DEFINITION, {
      variables: { definition: parametersDefinition }
    });

    const parametersResult = await parametersResponse.json();
    
    if (parametersResult.data.metafieldDefinitionCreate.userErrors.length > 0) {
      console.error('Error creating parameters definition:', parametersResult.data.metafieldDefinitionCreate.userErrors);
    } else {
      results.parameters = parametersResult.data.metafieldDefinitionCreate.createdDefinition;
    }

    // Create definition for filaments
    const filamentsDefinition = {
      namespace: "printing_app",
      key: "filaments",
      name: "Available Filaments",
      description: "List of available filament types for 3D printing",
      ownerType: "SHOP",
      type: "json",
      access: {
        storefront: "PUBLIC_READ"
      }
    };

    const filamentsResponse = await admin.graphql(CREATE_METAFIELD_DEFINITION, {
      variables: { definition: filamentsDefinition }
    });

    const filamentsResult = await filamentsResponse.json();
    
    if (filamentsResult.data.metafieldDefinitionCreate.userErrors.length > 0) {
      console.error('Error creating filaments definition:', filamentsResult.data.metafieldDefinitionCreate.userErrors);
    } else {
      results.filaments = filamentsResult.data.metafieldDefinitionCreate.createdDefinition;
    }

    // Create definition for orders (NEW)
    const ordersDefinition = {
      namespace: "printing_app",
      key: "orders",
      name: "3D Print Orders",
      description: "List of custom 3D print orders",
      ownerType: "SHOP",
      type: "json",
      access: {
        storefront: "PRIVATE" // Orders private
      }
    };

    const ordersResponse = await admin.graphql(CREATE_METAFIELD_DEFINITION, {
      variables: { definition: ordersDefinition }
    });

    const ordersResult = await ordersResponse.json();
    
    if (ordersResult.data.metafieldDefinitionCreate.userErrors.length > 0) {
      console.error('Error creating orders definition:', ordersResult.data.metafieldDefinitionCreate.userErrors);
    } else {
      results.orders = ordersResult.data.metafieldDefinitionCreate.createdDefinition;
    }

    return json({
      success: true,
      definitions: results,
      message: "Metafield definitions created successfully"
    });

  } catch (error) {
    console.error('Error in setup-metafields route:', error);
    return json(
      { error: 'Failed to setup metafield definitions: ' + error.message },
      { status: 500 }
    );
  }
}