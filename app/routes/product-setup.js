// app/utils/product-setup.js
// Shared functions for product setup that can be used in both API endpoints and webhooks

export async function autoSetupCustomProduct(admin, shopDomain) {
  console.log('🚀 Starting automatic product and theme setup for:', shopDomain);
  
  // Step 1: Create the custom 3D printing product
  const product = await createCustomProduct(admin);
  console.log('✅ Product created:', product.title);
  
  // Step 2: Create a dedicated product template with the UI block
  const templateKey = await createProductTemplate(admin, product.handle);
  console.log('✅ Product template created:', templateKey);
  
  // Step 3: Assign the template to the product
  await assignTemplateToProduct(admin, product.id, product.handle);
  console.log('✅ Template assigned to product');
  
  const productUrl = `https://${shopDomain}/products/${product.handle}`;
  console.log('🎉 Setup complete! Product URL:', productUrl);
  
  return {
    success: true,
    product: {
      id: product.id,
      title: product.title,
      handle: product.handle,
      url: productUrl
    },
    templateKey: templateKey
  };
}

export async function createCustomProduct(admin) {
  const product = new admin.rest.resources.Product({ session: admin.session });
  
  product.title = "Custom 3D Printing";
  product.body_html = `
    <h3>🖨️ Custom 3D Printing Service</h3>
    <p>Upload your 3D file and get an instant quote! We'll print your custom design with professional quality.</p>
    
    <h4>✨ What's Included:</h4>
    <ul>
      <li>Professional 3D printing service</li>
      <li>Multiple material options (PLA, ABS, PETG)</li>
      <li>Instant pricing calculator</li>
      <li>File validation and optimization</li>
      <li>Quality guarantee</li>
    </ul>
    
    <h4>📁 Supported File Types:</h4>
    <p>STL, OBJ, 3MF (Max 50MB)</p>
    
    <p><strong>How it works:</strong> Simply upload your 3D file below, customize your print settings, and get an instant quote. We'll handle the rest!</p>
  `;
  product.vendor = "3D Print Service";
  product.product_type = "Custom Manufacturing";
  product.handle = "custom-3d-printing";
  product.published = true;
  product.tags = "3d printing, custom, manufacturing, upload";
  
  product.options = [{ name: "Service Type", values: ["Custom 3D Print"] }];
  
  product.variants = [{
    title: "Custom 3D Print",
    price: "0.00",
    sku: "3D-CUSTOM-001",
    inventory_management: null,
    inventory_policy: "continue",
    fulfillment_service: "manual",
    requires_shipping: true,
    taxable: true,
    weight: 0,
    weight_unit: "lb"
  }];

  await product.save({ update: true });
  return product;
}

export async function createProductTemplate(admin, productHandle) {
  const themes = await admin.rest.resources.Theme.all({
    session: admin.session,
  });
  
  const publishedTheme = themes.data.find(theme => theme.role === 'main');
  
  if (!publishedTheme) {
    throw new Error('No published theme found');
  }

  const customTemplate = {
    sections: {
      main: {
        type: "product-form",
        blocks: {
          vendor: {
            type: "text",
            settings: {
              text: "{{ product.vendor }}",
              text_style: "body"
            }
          },
          title: {
            type: "title",
            settings: {}
          },
          price: {
            type: "price",
            settings: {}
          },
          "3d_customizer": {
            type: "3d-print-customizer@YOUR_APP_HANDLE", // ⚠️ REPLACE WITH YOUR ACTUAL APP HANDLE
            settings: {
              title: "Customize Your 3D Print",
              subtitle: "Upload your file and configure your print settings",
              max_file_size: 50
            }
          },
          description: {
            type: "description",
            settings: {}
          },
          buy_buttons: {
            type: "buy_buttons",
            settings: {
              show_dynamic_checkout: true,
              show_gift_card_recipient: false
            }
          },
          share: {
            type: "share",
            settings: {
              share_label: "Share"
            }
          }
        },
        block_order: [
          "vendor",
          "title", 
          "price",
          "3d_customizer",
          "description",
          "buy_buttons",
          "share"
        ],
        settings: {
          enable_sticky_info: true,
          media_size: "large",
          constrain_to_viewport: true,
          media_fit: "contain"
        }
      }
    },
    order: ["main"]
  };

  const templateKey = `templates/product.${productHandle}.json`;
  
  const asset = new admin.rest.resources.Asset({ session: admin.session });
  asset.theme_id = publishedTheme.id;
  asset.key = templateKey;
  asset.value = JSON.stringify(customTemplate, null, 2);
  
  await asset.save({ update: true });
  return templateKey;
}

export async function assignTemplateToProduct(admin, productId, productHandle) {
  const product = new admin.rest.resources.Product({ session: admin.session });
  product.id = productId;
  product.template_suffix = productHandle;
  
  await product.save({ update: true });
  return product;
}

export async function verifySetup(admin, shopDomain) {
  try {
    const products = await admin.rest.resources.Product.all({
      session: admin.session,
      handle: "custom-3d-printing",
    });

    const setupProduct = products.data.find(p => p.handle === "custom-3d-printing");
    
    if (setupProduct) {
      return {
        success: true,
        verified: true,
        product: {
          id: setupProduct.id,
          title: setupProduct.title,
          handle: setupProduct.handle,
          url: `https://${shopDomain}/products/${setupProduct.handle}`
        }
      };
    }

    return {
      success: true,
      verified: false,
      message: "Custom 3D printing product not found"
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}