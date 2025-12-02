import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  const { admin } = await authenticate.public.appProxy(request);

  if (!admin) return json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const filename = formData.get("filename");
  const mimeType = formData.get("mimeType");
  const fileSize = formData.get("fileSize");

  const response = await admin.graphql(
    `#graphql
    mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets {
          url
          resourceUrl
          parameters { name, value }
        }
      }
    }`,
    {
      variables: {
        input: [{
          resource: "FILE",
          filename: filename,
          mimeType: mimeType,
          fileSize: fileSize,
          httpMethod: "POST"
        }]
      }
    }
  );

  const data = await response.json();
  return json(data.data.stagedUploadsCreate.stagedTargets[0]);
}