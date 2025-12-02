import { 
  Page, 
  Card, 
  Text, 
  Layout, 
  BlockStack,
  List,
  Link,
  InlineStack,
  Box,
  Divider,
  Banner,
  Button
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { json } from "@remix-run/node";

export const loader = async () => {
  return json({});
};

export default function Help() {
  const handleContactSupport = () => {
    // This could open a modal, redirect to support, etc.
    window.open('mailto:support@novaprint.com?subject=3D Printing App Support', '_blank');
  };

  return (
    <Page>
      <TitleBar title="Help & Support" />
      
      <Layout>
        {/* Welcome Banner */}
        <Layout.Section>
          <Banner title="Need help with your 3D printing app?" tone="info">
            <Text as="p" variant="bodyMd">
              Find answers to common questions below, or contact our support team for personalized assistance.
            </Text>
          </Banner>
        </Layout.Section>

        {/* FAQ Section */}
        <Layout.Section>
          <Card>
            <BlockStack gap="500">
              <Box padding="400">
                <BlockStack gap="400">
                  <Text as="h2" variant="headingXl">
                    Frequently Asked Questions
                  </Text>
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Quick answers to the most common questions about using your 3D printing management app.
                  </Text>
                </BlockStack>
              </Box>

              <Divider />

              <Box padding="400">
                <BlockStack gap="600">
                  {/* FAQ Item 1 */}
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingMd">
                      1. How do I add product items in my store?
                    </Text>
                    <Text as="p" variant="bodyMd">
                      You can add 3D printing products directly through your Shopify admin panel. Go to Products → Add product, 
                      set up your product details, and customers will be able to upload their 3D files during checkout using our app integration.
                    </Text>
                  </BlockStack>

                  <Divider />

                  {/* FAQ Item 2 */}
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingMd">
                      2. How do I edit the quoting rates?
                    </Text>
                    <Text as="p" variant="bodyMd">
                      Navigate to the Setup page in your app to configure your pricing parameters. You can adjust base prices, 
                      infill rates, wall thickness multipliers, time rates, and add different filament types with custom pricing.
                    </Text>
                  </BlockStack>

                  <Divider />

                  {/* FAQ Item 3 */}
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingMd">
                      3. How do I access the 3D printing files?
                    </Text>
                    <Text as="p" variant="bodyMd">
                      Go to the "View Orders" section to see all customer orders. Each order has an "Open File" button that 
                      directly links to the customer's 3D model file stored securely in Google Cloud Storage.
                    </Text>
                  </BlockStack>

                  <Divider />

                  {/* FAQ Item 4 */}
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingMd">
                      4. How long would the 3D files stay available?
                    </Text>
                    <Text as="p" variant="bodyMd">
                      Customer 3D files are stored securely for 90 days from the order date. After this period, files are 
                      automatically archived. You can download and save important files locally for longer-term storage if needed.
                    </Text>
                  </BlockStack>
                </BlockStack>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Contact Support Section */}
        <Layout.Section>
          <Card>
            <BlockStack gap="500">
              <Box padding="400">
                <BlockStack gap="400">
                  <Text as="h2" variant="headingXl">
                    Contact Support
                  </Text>
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Still need help? Our support team is here to assist you with any questions or technical issues.
                  </Text>
                </BlockStack>
              </Box>

              <Divider />

              <Box padding="400">
                <BlockStack gap="500">
                  <InlineStack gap="600" wrap={false}>
                    <Box minWidth="200px">
                      <BlockStack gap="200">
                        <Text as="h3" variant="headingMd">
                          Email Support
                        </Text>
                        <Text as="p" variant="bodyMd">
                          Get help via email within 24 hours
                        </Text>
                        <Link url="mailto:support@novaprint.com" external>
                          support@novaprint.com
                        </Link>
                      </BlockStack>
                    </Box>

                    <Box minWidth="200px">
                      <BlockStack gap="200">
                        <Text as="h3" variant="headingMd">
                          Documentation
                        </Text>
                        <Text as="p" variant="bodyMd">
                          Comprehensive guides and tutorials
                        </Text>
                        <Link url="https://docs.novaprint.com" external>
                          View Documentation
                        </Link>
                      </BlockStack>
                    </Box>

                    <Box minWidth="200px">
                      <BlockStack gap="200">
                        <Text as="h3" variant="headingMd">
                          Live Chat
                        </Text>
                        <Text as="p" variant="bodyMd">
                          Mon-Fri, 9AM-6PM EST
                        </Text>
                        <Button onClick={handleContactSupport}>
                          Start Chat
                        </Button>
                      </BlockStack>
                    </Box>
                  </InlineStack>
                </BlockStack>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Additional Resources */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Box padding="400">
                <BlockStack gap="400">
                  <Text as="h2" variant="headingLg">
                    Additional Resources
                  </Text>
                  <List type="bullet">
                    <List.Item>
                      <Link url="https://help.shopify.com/en/manual/apps" external>
                        Shopify App Management Guide
                      </Link>
                    </List.Item>
                    <List.Item>
                      <Link url="/app/setup">
                        3D Printing Setup Configuration
                      </Link>
                    </List.Item>
                    <List.Item>
                      <Link url="/app/view-order">
                        Order Management Tutorial
                      </Link>
                    </List.Item>
                    <List.Item>
                      <Link url="https://cloud.google.com/storage/docs" external>
                        Google Cloud Storage Documentation
                      </Link>
                    </List.Item>
                  </List>
                </BlockStack>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* App Information */}
        <Layout.Section>
          <Card subdued>
            <Box padding="400">
              <BlockStack gap="300">
                <Text as="h3" variant="headingMd">
                  App Information
                </Text>
                <InlineStack gap="600">
                  <BlockStack gap="100">
                    <Text variant="bodyMd" fontWeight="semibold">Version</Text>
                    <Text variant="bodyMd" tone="subdued">1.0.0</Text>
                  </BlockStack>
                  <BlockStack gap="100">
                    <Text variant="bodyMd" fontWeight="semibold">Last Updated</Text>
                    <Text variant="bodyMd" tone="subdued">July, 22nd 2025</Text>
                  </BlockStack>
                  <BlockStack gap="100">
                    <Text variant="bodyMd" fontWeight="semibold">Developer</Text>
                    <Text variant="bodyMd" tone="subdued">NovaPrint</Text>
                  </BlockStack>
                </InlineStack>
              </BlockStack>
            </Box>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}