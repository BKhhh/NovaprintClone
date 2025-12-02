// app/routes/api.admin.check-setup.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    
    // Check if metafield definitions exist
    const CHECK_DEFINITIONS = `
      query {
        metafieldDefinitions(first: 10, ownerType: SHOP) {
          nodes {
            namespace
            key
            access {
              storefront
            }
          }
        }
      }
    `;
    
    const response = await admin.graphql(CHECK_DEFINITIONS);
    const { data } = await response.json();
    
    const hasParameters = data.metafieldDefinitions.nodes.some(
      def => def.namespace === 'printing_app' && def.key === 'parameters' && def.access.storefront === 'PUBLIC_READ'
    );
    
    const hasFilaments = data.metafieldDefinitions.nodes.some(
      def => def.namespace === 'printing_app' && def.key === 'filaments' && def.access.storefront === 'PUBLIC_READ'
    );
    
    return json({
      initialized: hasParameters && hasFilaments
    });
    
  } catch (error) {
    console.error('Error checking setup:', error);
    return json({ initialized: false });
  }
}
