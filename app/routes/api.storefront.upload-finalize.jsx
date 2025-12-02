import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export async function action({ request }) {
  const { admin } = await authenticate.public.appProxy(request);
  if (!admin) return json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const resourceUrl = formData.get("resourceUrl");

  const response = await admin.graphql(
    `#graphql
    mutation fileCreate($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files { id }
      }
    }`,
    {
      variables: {
        files: [{ originalSource: resourceUrl, contentType: "FILE" }]
      }
    }
  );

  const data = await response.json();
  const fileId = data.data.fileCreate.files[0]?.id;
  return json({ fileId });
}