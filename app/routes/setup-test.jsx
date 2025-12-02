import { useState } from 'react';
import { Page, Button, Card, Text, BlockStack } from '@shopify/polaris';
import { TitleBar } from "@shopify/app-bridge-react";

export default function SetupTest() {
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const setupMetafields = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/setup-metafields', {
        method: 'POST'
      });
      const data = await response.json();
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const testStorefront = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/test-storefront?shop=test-store-novaprint');
      const data = await response.json();
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page>
      <TitleBar title="Setup Test" />
      <Card>
        <BlockStack gap="400">
          <Text variant="headingMd">Debug Tools</Text>
          
          <Button 
            onClick={setupMetafields} 
            loading={loading}
            primary
          >
            Setup Metafield Definitions
          </Button>
          
          <Button 
            onClick={testStorefront} 
            loading={loading}
          >
            Test Storefront API Token
          </Button>
          
          {result && (
            <div style={{ 
              marginTop: '1rem', 
              padding: '1rem', 
              background: '#f6f6f7', 
              borderRadius: '6px',
              fontFamily: 'monospace',
              fontSize: '12px',
              overflow: 'auto'
            }}>
              <pre>{result}</pre>
            </div>
          )}
        </BlockStack>
      </Card>
    </Page>
  );
}