import {
  json,
  redirect,
  ActionFunction,
} from '@remix-run/node'
import {
  useActionData,
  Form,
  useNavigation,
  useLocation,
} from '@remix-run/react'
import {
  Page,
  Layout,
  TextField,
  Button,
  BlockStack,
  Text,
  Toast,
  Frame,
  Checkbox,
} from '@shopify/polaris'
import { useState, useEffect } from 'react'
import { authenticate } from '../shopify.server'

const CREATE_PRODUCT_MUTATION = `
  mutation productCreate($input: ProductInput!) {
    productCreate(input: $input) {
      product {
        id
        title
        descriptionHtml
        status
        tags
        productType
      }
      userErrors {
        field
        message
      }
    }
  }
`

const GET_PUBLICATIONS_QUERY = `
  query getPublications {
    publications(first: 20) {
      edges {
        node {
          id
          name
        }
      }
    }
  }
`

export const action: ActionFunction = async ({ request }) => {
  const { admin } = await authenticate.admin(request)
  const formData = await request.formData()

  const title = formData.get('title')
  const descriptionHtml = formData.get('descriptionHtml')
  const enable3DCustomizer = formData.get('enable3DCustomizer') === 'on'

  if (typeof title !== 'string' || typeof descriptionHtml !== 'string') {
    return json({ error: 'Invalid form submission' })
  }

  try {
    // Get all available publications (sales channels)
    const publicationsResponse = await admin.graphql(GET_PUBLICATIONS_QUERY)
    const publicationsData = await publicationsResponse.json()
    
    const publications = publicationsData?.data?.publications?.edges?.map((edge: any) => ({
      publicationId: edge.node.id
    })) || []

    // Prepare product input - ALL products get 3D customizer settings
    const productInput: any = {
      title,
      descriptionHtml,
      status: 'ACTIVE',
      published: true,
      publications,
      productType: 'Custom 3D Print',  // Set for ALL products
      tags: ['3d-printable'],          // Set for ALL products
    }

    // For 3D customizer products, add the special marker to the title
    if (enable3DCustomizer) {
      productInput.title = title + ' [3D-CUSTOMIZABLE]'
    }

    console.log('Product input being sent:', productInput)

    // Create the product
    const response = await admin.graphql(CREATE_PRODUCT_MUTATION, {
      variables: {
        input: productInput,
      },
    })

    const data = await response.json()
    const errors = data?.data?.productCreate?.userErrors || []

    if (errors.length > 0) {
      return json({ errors })
    }

    const successMessage = enable3DCustomizer 
      ? '?success=true&customizer=true' 
      : '?success=true'

    return redirect(`/app/create-product${successMessage}`)
  } catch (error) {
    console.error('Error creating product:', error)
    return json({ 
      errors: [{ message: 'Failed to create product. Please try again.' }] 
    })
  }
}

export default function CreateProductPage() {
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const location = useLocation()

  const [title, setTitle] = useState('')
  const [descriptionHtml, setDescriptionHtml] = useState('')
  const [enable3DCustomizer, setEnable3DCustomizer] = useState(false)
  const [toastActive, setToastActive] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  const isLoading = navigation.state === 'submitting'

  useEffect(() => {
    const urlParams = new URLSearchParams(location.search)
    const hasSuccessFlag = urlParams.get('success') === 'true'
    const hasCustomizerFlag = urlParams.get('customizer') === 'true'
    
    if (hasSuccessFlag) {
      if (hasCustomizerFlag) {
        setToastMessage('Product created successfully with 3D customizer enabled!')
      } else {
        setToastMessage('Product created successfully with 3D customizer enabled!')
      }
      setToastActive(true)
      
      const newUrl = location.pathname
      window.history.replaceState(null, '', newUrl)
      
      setTitle('')
      setDescriptionHtml('')
      setEnable3DCustomizer(false)
    }
  }, [location.key])

  const toggleToast = () => setToastActive(false)

  return (
    <Frame>
      <Page title="Create Product">
        <Form method="post">
          <Layout>
            <Layout.Section>
              <BlockStack gap="400">
                <TextField
                  name="title"
                  label="Product Title"
                  value={title}
                  onChange={setTitle}
                  autoComplete="off"
                  required
                />

                <TextField
                  name="descriptionHtml"
                  label="Product Description"
                  value={descriptionHtml}
                  onChange={setDescriptionHtml}
                  multiline={4}
                  required
                />

                <Checkbox
                  label="Enable 3D Print Customizer"
                  helpText="This will add the customizer interface to the product page"
                  checked={enable3DCustomizer}
                  onChange={setEnable3DCustomizer}
                  name="enable3DCustomizer"
                />

                <div style={{ 
                  padding: '1rem', 
                  background: '#e8f5e8', 
                  borderRadius: '8px',
                  border: '1px solid #c3e6cb'
                }}>
                  <Text as="p" variant="bodyMd" tone="subdued">
                    <strong>All products created here will have:</strong>
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    • Product type: "Custom 3D Print"<br/>
                    • Tag: "3d-printable"<br/>
                    • Published to all sales channels<br/>
                    {enable3DCustomizer && '• Enhanced 3D customizer interface'}
                  </Text>
                </div>

                <Button submit variant="primary" loading={isLoading}>
                  {isLoading ? 'Creating…' : 'Create Product'}
                </Button>

                {actionData?.errors &&
                  actionData.errors.map((err, i) => (
                    <Text key={i} as="p" tone="critical">
                      {err.message}
                    </Text>
                  ))}
              </BlockStack>
            </Layout.Section>
          </Layout>
        </Form>

        {toastActive && (
          <Toast content={toastMessage} onDismiss={toggleToast} />
        )}
      </Page>
    </Frame>
  )
}