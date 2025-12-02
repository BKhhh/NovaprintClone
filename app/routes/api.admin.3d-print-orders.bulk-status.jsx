import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

const UPDATE_ORDER_METAFIELD = `
  mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        id
        key
        value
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
  
  if (request.method !== 'PUT') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const { orderIds, status } = await request.json();
    
    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return json({ error: 'Order IDs are required' }, { status: 400 });
    }

    const metafieldsToSet = orderIds.map(id => ({
      ownerId: id,
      namespace: '3d_print',
      key: 'status',
      value: status,
      type: 'single_line_text_field'
    }));

    const response = await admin.graphql(UPDATE_ORDER_METAFIELD, {
      variables: {
        metafields: metafieldsToSet
      }
    });

    const data = await response.json();
    
    if (data.data.metafieldsSet.userErrors.length > 0) {
      throw new Error(data.data.metafieldsSet.userErrors[0].message);
    }

    return json({ success: true, updated: orderIds.length });

  } catch (error) {
    console.error('Failed to bulk update orders:', error);
    return json({ error: error.message }, { status: 500 });
  }
}