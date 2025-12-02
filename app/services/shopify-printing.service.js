// Enhanced shopify-printing.service.js
export class ShopifyPrintingService {
  
  static QUERIES = {
    GET_SHOP_AND_METAFIELDS: `
      query getShopAndMetafields {
        shop {
          id
          metafields(first: 10, namespace: "printing_app") {
            nodes {
              id
              namespace
              key
              value
            }
          }
        }
      }
    `,
    
    CREATE_METAFIELD: `
      mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            namespace
            key
            value
          }
          userErrors {
            field
            message
          }
        }
      }
    `,

    // New: Create metafield definitions
    CREATE_METAFIELD_DEFINITION: `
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
    `,

    CHECK_METAFIELD_DEFINITIONS: `
      query {
        metafieldDefinitions(first: 20, ownerType: SHOP) {
          nodes {
            id
            namespace
            key
            access {
              storefront
            }
          }
        }
      }
    `
  };

  constructor(admin) {
    this.admin = admin;
    this.shopId = null;
  }

  // Ensure metafield definitions exist
  async ensureMetafieldDefinitions() {
    try {
      // Check if definitions already exist
      const checkResponse = await this.admin.graphql(ShopifyPrintingService.QUERIES.CHECK_METAFIELD_DEFINITIONS);
      const { data } = await checkResponse.json();
      
      const existingDefinitions = data.metafieldDefinitions.nodes.filter(
        def => def.namespace === 'printing_app'
      );
      
      const hasParameters = existingDefinitions.some(def => def.key === 'parameters');
      const hasFilaments = existingDefinitions.some(def => def.key === 'filaments');
      
      const results = [];
      
      // Create parameters definition if missing
      if (!hasParameters) {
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
        
        const paramResponse = await this.admin.graphql(
          ShopifyPrintingService.QUERIES.CREATE_METAFIELD_DEFINITION,
          { variables: { definition: parametersDefinition } }
        );
        
        const paramResult = await paramResponse.json();
        results.push({ type: 'parameters', result: paramResult });
        
        console.log('Created parameters metafield definition');
      }
      
      // Create filaments definition if missing
      if (!hasFilaments) {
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
        
        const filamentResponse = await this.admin.graphql(
          ShopifyPrintingService.QUERIES.CREATE_METAFIELD_DEFINITION,
          { variables: { definition: filamentsDefinition } }
        );
        
        const filamentResult = await filamentResponse.json();
        results.push({ type: 'filaments', result: filamentResult });
        
        console.log('Created filaments metafield definition');
      }
      
      return {
        created: results.length > 0,
        results,
        hasParameters: hasParameters || results.some(r => r.type === 'parameters'),
        hasFilaments: hasFilaments || results.some(r => r.type === 'filaments')
      };
      
    } catch (error) {
      console.error('Error ensuring metafield definitions:', error);
      throw error;
    }
  }

  // Get shop ID (cached)
  async getShopId() {
    if (this.shopId) {
      return this.shopId;
    }

    try {
      const response = await this.admin.graphql(`
        query {
          shop {
            id
          }
        }
      `);
      const { data } = await response.json();
      this.shopId = data.shop.id;
      return this.shopId;
    } catch (error) {
      console.error('Error getting shop ID:', error);
      throw error;
    }
  }

  // Updated: Save printing parameters (with auto-definition creation)
  async updatePrintingParameters(parameters) {
    try {
      // First, ensure metafield definitions exist
      await this.ensureMetafieldDefinitions();
      
      const shopId = await this.getShopId();
      
      const metafields = [{
        ownerId: shopId,
        namespace: "printing_app",
        key: "parameters",
        value: JSON.stringify(parameters),
        type: "json"
      }];

      const response = await this.admin.graphql(
        ShopifyPrintingService.QUERIES.CREATE_METAFIELD,
        { variables: { metafields } }
      );

      const { data } = await response.json();
      
      if (data.metafieldsSet.userErrors.length > 0) {
        throw new Error(data.metafieldsSet.userErrors[0].message);
      }

      console.log('Printing parameters saved to metafield');
      return data.metafieldsSet.metafields[0];
    } catch (error) {
      console.error('Error updating printing parameters:', error);
      throw error;
    }
  }

  // Updated: Save filaments (with auto-definition creation)
  async updateFilaments(filaments) {
    try {
      // First, ensure metafield definitions exist
      await this.ensureMetafieldDefinitions();
      
      const shopId = await this.getShopId();
      
      const metafields = [{
        ownerId: shopId,
        namespace: "printing_app",
        key: "filaments",
        value: JSON.stringify(filaments),
        type: "json"
      }];

      const response = await this.admin.graphql(
        ShopifyPrintingService.QUERIES.CREATE_METAFIELD,
        { variables: { metafields } }
      );

      const { data } = await response.json();
      
      if (data.metafieldsSet.userErrors.length > 0) {
        throw new Error(data.metafieldsSet.userErrors[0].message);
      }

      console.log('Filaments saved to metafield');
      return data.metafieldsSet.metafields[0];
    } catch (error) {
      console.error('Error updating filaments:', error);
      throw error;
    }
  }

  // Get printing parameters from Shopify metafields
  async getPrintingParameters() {
    try {
      const response = await this.admin.graphql(ShopifyPrintingService.QUERIES.GET_SHOP_AND_METAFIELDS);
      const { data } = await response.json();
      
      const metafields = data.shop.metafields.nodes;
      const parametersField = metafields.find(m => m.key === 'parameters');
      
      if (parametersField) {
        return JSON.parse(parametersField.value);
      } else {
        // Return default parameters
        return {
          basePrice: 10.0,
          infillRate: 0.05,
          wallRate: 2.50,
          timeRate: 5.0
        };
      }
    } catch (error) {
      console.error('Error getting printing parameters:', error);
      throw error;
    }
  }

  // Get filaments from Shopify metafields
  async getFilaments() {
    try {
      const response = await this.admin.graphql(ShopifyPrintingService.QUERIES.GET_SHOP_AND_METAFIELDS);
      const { data } = await response.json();
      
      const metafields = data.shop.metafields.nodes;
      const filamentsField = metafields.find(m => m.key === 'filaments');
      
      if (filamentsField) {
        return JSON.parse(filamentsField.value);
      } else {
        return [];
      }
    } catch (error) {
      console.error('Error getting filaments:', error);
      throw error;
    }
  }

  // Add a new filament
  async addFilament(newFilament) {
    const filaments = await this.getFilaments();
    const filamentWithId = {
      ...newFilament,
      id: Date.now().toString(),
      status: 'active',
      createdAt: new Date().toISOString()
    };
    
    filaments.push(filamentWithId);
    await this.updateFilaments(filaments);
    return filamentWithId;
  }

  // Update an existing filament
  async updateFilament(filamentId, updates) {
    const filaments = await this.getFilaments();
    const index = filaments.findIndex(f => f.id === filamentId);
    
    if (index === -1) {
      throw new Error('Filament not found');
    }
    
    filaments[index] = { ...filaments[index], ...updates, updatedAt: new Date().toISOString() };
    await this.updateFilaments(filaments);
    return filaments[index];
  }

  // Delete a filament
  async deleteFilament(filamentId) {
    const filaments = await this.getFilaments();
    const filteredFilaments = filaments.filter(f => f.id !== filamentId);
    await this.updateFilaments(filteredFilaments);
    return true;
  }

  // Toggle filament status
  async toggleFilamentStatus(filamentId) {
    const filaments = await this.getFilaments();
    const filament = filaments.find(f => f.id === filamentId);
    
    if (!filament) {
      throw new Error('Filament not found');
    }
    
    filament.status = filament.status === 'active' ? 'disabled' : 'active';
    filament.updatedAt = new Date().toISOString();
    
    await this.updateFilaments(filaments);
    return filament;
  }
}