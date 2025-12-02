// app/routes/api.admin.test.jsx
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  try {
    const { admin, session } = await authenticate.admin(request);
    return json({ 
      status: "API routes are working!",
      timestamp: new Date().toISOString(),
      shop: session.shop
    });
  } catch (error) {
    return json({ 
      error: "Authentication failed",
      message: error.message 
    }, { status: 401 });
  }
}

export async function action({ request }) {
  try {
    const { admin, session } = await authenticate.admin(request);
    return json({ 
      status: "POST request working!",
      method: request.method,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return json({ 
      error: "Authentication failed",
      message: error.message 
    }, { status: 401 });
  }
}