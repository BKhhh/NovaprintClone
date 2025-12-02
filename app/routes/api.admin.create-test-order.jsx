import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

const CREATE_DRAFT_ORDER = `
  mutation draftOrderCreate($input: DraftOrderInput!) {
    draftOrderCreate(input: $input) {
      draftOrder {
        id
        name
        order {
          id
          name
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const COMPLETE_DRAFT_ORDER = `
  mutation draftOrderComplete($id: ID!) {
    draftOrderComplete(id: $id) {
      draftOrder {
        id
        order {
          id
          name
        }
      }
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
    
    // Sample 3D print order data
    const testOrders = [
      {
        customerEmail: "john.smith@example.com",
        fileName: "phone-case.stl",
        fileSize: "2.4 MB",
        totalPrice: 45.50,
        printSettings: {
          infill: "20%",
          wallThickness: "1.2mm",
          material: "PLA Red",
          printTime: "2.5 hrs",
          weight: "85g"
        },
        customerName: "John Smith",
        customerPhone: "+1-555-0123"
      },
      {
        customerEmail: "sarah.wilson@example.com", 
        fileName: "custom-bracket.stl",
        fileSize: "3.1 MB",
        totalPrice: 67.25,
        printSettings: {
          infill: "30%",
          wallThickness: "1.6mm", 
          material: "PETG Clear",
          printTime: "4.1 hrs",
          weight: "125g"
        },
        customerName: "Sarah Wilson",
        customerPhone: "+1-555-0124"
      }
    ];

    const randomOrder = testOrders[Math.floor(Math.random() * testOrders.length)];

    // Create draft order that mimics your 3D customizer output
    const draftOrderInput = {
      email: randomOrder.customerEmail,
      lineItems: [
        {
          title: "Custom 3D Print - " + randomOrder.fileName,
          quantity: 1,
          originalUnitPrice: randomOrder.totalPrice.toString(),
          // These custom attributes match what your liquid customizer sends
          customAttributes: [
            { key: '_is_3d_print', value: 'true' },
            { key: '_file_name', value: randomOrder.fileName },
            { key: '_file_size', value: randomOrder.fileSize },
            { key: '_custom_price', value: randomOrder.totalPrice.toString() },
            { key: 'Infill Density', value: randomOrder.printSettings.infill },
            { key: 'Wall Thickness', value: randomOrder.printSettings.wallThickness },
            { key: 'Material', value: randomOrder.printSettings.material },
            { key: 'Print Time', value: randomOrder.printSettings.printTime },
            { key: 'Weight', value: randomOrder.printSettings.weight }
          ]
        }
      ],
      shippingAddress: {
        firstName: randomOrder.customerName.split(' ')[0],
        lastName: randomOrder.customerName.split(' ')[1] || '',
        address1: '123 Test Street',
        city: 'Test City',
        province: 'Test State',
        country: 'United States',
        zip: '12345'
      },
      billingAddress: {
        firstName: randomOrder.customerName.split(' ')[0],
        lastName: randomOrder.customerName.split(' ')[1] || '',
        address1: '123 Test Street', 
        city: 'Test City',
        province: 'Test State',
        country: 'United States',
        zip: '12345'
      }
    };

    console.log('🔨 Creating draft order...');

    // Step 1: Create draft order
    const createResponse = await admin.graphql(CREATE_DRAFT_ORDER, {
      variables: { input: draftOrderInput }
    });

    const createData = await createResponse.json();
    
    if (createData.data.draftOrderCreate.userErrors.length > 0) {
      throw new Error(createData.data.draftOrderCreate.userErrors[0].message);
    }

    const draftOrderId = createData.data.draftOrderCreate.draftOrder.id;

    console.log('✅ Draft order created:', draftOrderId);

    // Step 2: Complete the draft order to make it a real order
    const completeResponse = await admin.graphql(COMPLETE_DRAFT_ORDER, {
      variables: { id: draftOrderId }
    });

    const completeData = await completeResponse.json();
    
    if (completeData.data.draftOrderComplete.userErrors.length > 0) {
      throw new Error(completeData.data.draftOrderComplete.userErrors[0].message);
    }

    const finalOrder = completeData.data.draftOrderComplete.draftOrder.order;

    console.log('🎉 Order completed:', finalOrder.name);

    return json({ 
      success: true, 
      orderId: finalOrder.id,
      orderName: finalOrder.name,
      message: `Test 3D print order ${finalOrder.name} created successfully!`
    });

  } catch (error) {
    console.error('❌ Failed to create test order:', error);
    return json({ error: error.message }, { status: 500 });
  }
}