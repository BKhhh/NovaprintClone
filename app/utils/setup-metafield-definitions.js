// app/utils/setup-metafield-definitions.js
export async function setupMetafieldDefinitions(admin) {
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

  try {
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
      console.log('Parameters metafield definition created:', parametersResult.data.metafieldDefinitionCreate.createdDefinition);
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
      console.log('Filaments metafield definition created:', filamentsResult.data.metafieldDefinitionCreate.createdDefinition);
    }

    return {
      parameters: parametersResult.data.metafieldDefinitionCreate.createdDefinition,
      filaments: filamentsResult.data.metafieldDefinitionCreate.createdDefinition
    };

  } catch (error) {
    console.error('Error setting up metafield definitions:', error);
    throw error;
  }
}