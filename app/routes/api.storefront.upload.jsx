import {
  json,
  unstable_createMemoryUploadHandler,
  unstable_parseMultipartFormData,
} from "@remix-run/node";

// Note: Removed 'type ActionFunctionArgs' from imports and function signature
export async function action({ request }) {
  // 1. Handle the file upload in memory (limit to 50MB)
  const uploadHandler = unstable_createMemoryUploadHandler({
    maxPartSize: 50 * 1024 * 1024, // 50MB
  });

  try {
    // 2. Parse the form data
    const formData = await unstable_parseMultipartFormData(
      request,
      uploadHandler
    );

    // 3. Get the file
    const file = formData.get("file");

    // 4. Validate
    if (!file || file.size === 0) {
      return json({ success: false, error: "No file provided." }, { status: 400 });
    }

    console.log("✅ File received in backend:", file.name, file.size);

    // 5. (TODO) SAVE FILE HERE
    // In the future, you will upload 'file' to Shopify Files API here.
    // For now, we return success so the checkout works.

    return json({
      success: true,
      fileInfo: {
        id: "mock-file-id-12345", 
        fileToken: "mock-file-token-abcde"
      },
    });

  } catch (error) {
    console.error("❌ File upload error:", error);
    return json({ success: false, error: "Error processing file." }, { status: 500 });
  }
}