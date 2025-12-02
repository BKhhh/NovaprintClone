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
  const { admin } = await authenticate.admin(request);
  
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const sampleOrder = await request.json();

    // Create a draft order first
    const draftOrderInput = {
      email: sampleOrder.customerEmail,
      lineItems: [
        {
          title: "Custom 3D Print - " + sampleOrder.fileName,
          quantity: 1,
          originalUnitPrice: sampleOrder.totalPrice.toString(),
          customAttributes: [
            { key: '_is_3d_print', value: 'true' },
            { key: '_file_name', value: sampleOrder.fileName },
            { key: '_custom_price', value: sampleOrder.totalPrice.toString() },
            { key: 'Infill Density', value: sampleOrder.printSettings.infill },
            { key: 'Wall Thickness', value: sampleOrder.printSettings.wallThickness },
            { key: 'Material', value: sampleOrder.printSettings.material },
            { key: 'Print Time', value: sampleOrder.printSettings.printTime },
            { key: 'Weight', value: sampleOrder.printSettings.weight }
          ]
        }
      ],
      shippingAddress: {
        firstName: sampleOrder.customerName.split(' ')[0] || 'Test',
        lastName: sampleOrder.customerName.split(' ')[1] || 'Customer',
        address1: '123 Test Street',
        city: 'Test City',
        province: 'Test Province',
        country: 'Test Country',
        zip: '12345'
      },
      billingAddress: {
        firstName: sampleOrder.customerName.split(' ')[0] || 'Test',
        lastName: sampleOrder.customerName.split(' ')[1] || 'Customer',
        address1: '123 Test Street',
        city: 'Test City',
        province: 'Test Province',
        country: 'Test Country',
        zip: '12345'
      }
    };

    const createResponse = await admin.graphql(CREATE_DRAFT_ORDER, {
      variables: { input: draftOrderInput }
    });

    const createData = await createResponse.json();
    
    if (createData.data.draftOrderCreate.userErrors.length > 0) {
      throw new Error(createData.data.draftOrderCreate.userErrors[0].message);
    }

    const draftOrderId = createData.data.draftOrderCreate.draftOrder.id;

    // Complete the draft order to make it a real order
    const completeResponse = await admin.graphql(COMPLETE_DRAFT_ORDER, {
      variables: { id: draftOrderId }
    });

    const completeData = await completeResponse.json();
    
    if (completeData.data.draftOrderComplete.userErrors.length > 0) {
      throw new Error(completeData.data.draftOrderComplete.userErrors[0].message);
    }

    return json({ 
      success: true, 
      orderId: completeData.data.draftOrderComplete.draftOrder.order.id,
      orderName: completeData.data.draftOrderComplete.draftOrder.order.name
    });

  } catch (error) {
    console.error('Failed to create sample order:', error);
    return json({ error: error.message }, { status: 500 });
  }
}