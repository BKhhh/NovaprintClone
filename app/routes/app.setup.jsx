import { useState, useEffect, useCallback } from "react";
import {
  Page,
  Card,
  TextField,
  Button,
  Text,
  FormLayout,
  BlockStack,
  InlineGrid,
  Box,
  Divider,
  useBreakpoints,
  PageActions,
  ButtonGroup,
  EmptyState,
  IndexTable,
  Badge,
  useIndexResourceState,
  Modal,
  Frame,
  Toast,
  Banner,
  Spinner,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";

export default function SetupPage() {
  const { smUp } = useBreakpoints();
  
  // Pricing parameters state
  const [basePrice, setBasePrice] = useState("10");
  const [infillMultiplier, setInfillMultiplier] = useState("0.05");
  const [wallThicknessMultiplier, setWallThicknessMultiplier] = useState("2.50");
  const [timeRate, setTimeRate] = useState("5");
  
  // Filament management state
  const [filaments, setFilaments] = useState([]);
  const [newFilament, setNewFilament] = useState({
    name: "",
    type: "",
    color: "",
    rate: "",
  });
  
  // Modal and edit state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingFilament, setEditingFilament] = useState(null);
  const [editFilamentData, setEditFilamentData] = useState({
    name: "",
    type: "",
    color: "",
    rate: "",
  });
  
  // Toast state
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const showToast = (message) => {
    setToastMessage(message);
    setToastActive(true);
  };

  const toggleToastActive = () => setToastActive(!toastActive);

  // Simplified fetch function
  const makeRequest = async (url, options = {}) => {
    return fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      credentials: 'include',
    });
  };

  // Load settings from database
  const loadSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      
      const response = await makeRequest('/api/admin/printing-settings');

      if (response.ok) {
        const data = await response.json();
        
        if (data.parameters) {
          setBasePrice(data.parameters.basePrice.toString());
          setInfillMultiplier(data.parameters.infillRate.toString());
          setWallThicknessMultiplier(data.parameters.wallRate.toString());
          setTimeRate(data.parameters.timeRate.toString());
        }
        
        if (data.filaments) {
          setFilaments(data.filaments);
        }
        
        console.log('Settings loaded:', data);
      } else {
        console.error('Failed to load settings');
        showToast("Error loading settings");
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      showToast("Error loading settings");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load settings when component mounts
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Handle adding filament
  const handleAddFilament = useCallback(async () => {
    if (
      newFilament.name.trim() &&
      newFilament.type.trim() &&
      newFilament.color.trim() &&
      newFilament.rate.trim()
    ) {
      try {
        const filamentData = {
          name: newFilament.name.trim(),
          type: newFilament.type.trim(),
          color: newFilament.color.trim(),
          rate: parseFloat(newFilament.rate.trim())
        };

        // Validate rate
        if (isNaN(filamentData.rate) || filamentData.rate <= 0) {
          showToast("Please enter a valid rate greater than 0");
          return;
        }

        const response = await makeRequest('/api/admin/filaments', {
          method: 'POST',
          body: JSON.stringify(filamentData)
        });

        if (response.ok) {
          const result = await response.json();
          setFilaments([...filaments, result.filament]);
          setNewFilament({ name: "", type: "", color: "", rate: "" });
          showToast("Filament added successfully");
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to add filament');
        }
      } catch (error) {
        console.error('Error adding filament:', error);
        showToast("Error adding filament: " + error.message);
      }
    } else {
      showToast("Please fill in all fields before adding a filament");
    }
  }, [newFilament, filaments]);

  const handleClearForm = () => {
    setNewFilament({ name: "", type: "", color: "", rate: "" });
  };

  // Handle edit filament
  const handleEditFilament = (filament) => {
    setEditingFilament(filament);
    setEditFilamentData({
      name: filament.name,
      type: filament.type,
      color: filament.color,
      rate: filament.rate.toString(),
    });
    setIsEditModalOpen(true);
  };

  // Handle save edit
  const handleSaveEdit = useCallback(async () => {
    if (
      editFilamentData.name.trim() &&
      editFilamentData.type.trim() &&
      editFilamentData.color.trim() &&
      editFilamentData.rate.trim()
    ) {
      try {
        const rate = parseFloat(editFilamentData.rate.trim());
        
        // Validate rate
        if (isNaN(rate) || rate <= 0) {
          showToast("Please enter a valid rate greater than 0");
          return;
        }

        const updatedData = {
          id: editingFilament.id,
          name: editFilamentData.name.trim(),
          type: editFilamentData.type.trim(),
          color: editFilamentData.color.trim(),
          rate: rate
        };

        const response = await makeRequest('/api/admin/filaments', {
          method: 'PUT',
          body: JSON.stringify(updatedData)
        });

        if (response.ok) {
          const result = await response.json();
          setFilaments(filaments.map(f => 
            f.id === editingFilament.id ? result.filament : f
          ));
          setIsEditModalOpen(false);
          setEditingFilament(null);
          showToast("Filament updated successfully");
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to update filament');
        }
      } catch (error) {
        console.error('Error updating filament:', error);
        showToast("Error updating filament: " + error.message);
      }
    } else {
      showToast("Please fill in all fields");
    }
  }, [editingFilament, editFilamentData, filaments]);

  // Handle toggle status
  const handleToggleStatus = useCallback(async (filamentId) => {
    try {
      const response = await makeRequest('/api/admin/filaments', {
        method: 'PATCH',
        body: JSON.stringify({ id: filamentId })
      });

      if (response.ok) {
        const result = await response.json();
        setFilaments(filaments.map(f => 
          f.id === filamentId ? result.filament : f
        ));
        showToast("Filament status updated");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update filament status');
      }
    } catch (error) {
      console.error('Error updating filament status:', error);
      showToast("Error updating filament status: " + error.message);
    }
  }, [filaments]);

  // Handle delete filament
  const handleDeleteFilament = useCallback(async (filamentId) => {
    if (!confirm('Are you sure you want to delete this filament? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await makeRequest('/api/admin/filaments', {
        method: 'DELETE',
        body: JSON.stringify({ id: filamentId })
      });

      if (response.ok) {
        setFilaments(filaments.filter(f => f.id !== filamentId));
        showToast("Filament deleted successfully");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete filament');
      }
    } catch (error) {
      console.error('Error deleting filament:', error);
      showToast("Error deleting filament: " + error.message);
    }
  }, [filaments]);

  // Handle save settings
  const handleSaveSettings = useCallback(async () => {
    try {
      setIsSaving(true);
      
      // Validate inputs
      const basePriceNum = parseFloat(basePrice);
      const infillRateNum = parseFloat(infillMultiplier);
      const wallRateNum = parseFloat(wallThicknessMultiplier);
      const timeRateNum = parseFloat(timeRate);

      if (isNaN(basePriceNum) || basePriceNum < 0) {
        showToast("Please enter a valid base price");
        return;
      }
      if (isNaN(infillRateNum) || infillRateNum < 0) {
        showToast("Please enter a valid infill rate");
        return;
      }
      if (isNaN(wallRateNum) || wallRateNum < 0) {
        showToast("Please enter a valid wall thickness rate");
        return;
      }
      if (isNaN(timeRateNum) || timeRateNum < 0) {
        showToast("Please enter a valid time rate");
        return;
      }
      
      const settingsData = {
        parameters: {
          basePrice: basePriceNum,
          infillRate: infillRateNum,
          wallRate: wallRateNum,
          timeRate: timeRateNum
        }
      };

      const response = await makeRequest('/api/admin/printing-settings', {
        method: 'POST',
        body: JSON.stringify(settingsData)
      });

      if (response.ok) {
        showToast("Settings saved successfully");
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      showToast("Error saving settings: " + error.message);
    } finally {
      setIsSaving(false);
    }
  }, [basePrice, infillMultiplier, wallThicknessMultiplier, timeRate]);

  // Handle reset to defaults
  const handleResetToDefaults = () => {
    setBasePrice("10");
    setInfillMultiplier("0.05");
    setWallThicknessMultiplier("2.50");
    setTimeRate("5");
    showToast("Settings reset to default values");
  };

  // Index table setup
  const resourceName = {
    singular: 'filament',
    plural: 'filaments',
  };

  const {
    selectedResources,
    allResourcesSelected,
    handleSelectionChange,
  } = useIndexResourceState(filaments);

  const rowMarkup = filaments.map(
    ({ id, name, type, color, rate, status }, index) => (
      <IndexTable.Row
        id={id}
        key={id}
        selected={selectedResources.includes(id)}
        position={index}
      >
        <IndexTable.Cell>
          <Text variant="bodyMd" fontWeight="bold">
            {name}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>{type}</IndexTable.Cell>
        <IndexTable.Cell>{color}</IndexTable.Cell>
        <IndexTable.Cell>${rate.toFixed(3)}</IndexTable.Cell>
        <IndexTable.Cell>
          <Badge tone={status === "active" ? "success" : "critical"}>
            {status}
          </Badge>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <ButtonGroup>
            <Button size="micro" onClick={() => handleEditFilament({ id, name, type, color, rate, status })}>
              Edit
            </Button>
            <Button 
              size="micro" 
              tone={status === "active" ? "critical" : "success"}
              onClick={() => handleToggleStatus(id)}
            >
              {status === "active" ? "Disable" : "Enable"}
            </Button>
            <Button size="micro" tone="critical" onClick={() => handleDeleteFilament(id)}>
              Delete
            </Button>
          </ButtonGroup>
        </IndexTable.Cell>
      </IndexTable.Row>
    ),
  );

  const emptyStateMarkup = (
    <EmptyState
      heading="No filaments added yet"
      action={{
        content: 'Add your first filament',
        onAction: () => document.getElementById('filament-name-field')?.focus(),
      }}
      image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
    >
      <p>Add filament types to start calculating printing costs accurately.</p>
    </EmptyState>
  );

  const toastMarkup = toastActive ? (
    <Toast content={toastMessage} onDismiss={toggleToastActive} />
  ) : null;

  // Loading state for regular data loading
  if (isLoading) {
    return (
      <Frame>
        <Page>
          <TitleBar title="3D Printing Setup" />
          <Card>
            <BlockStack gap="400" align="center">
              <Spinner size="large" />
              <Text variant="bodyMd" alignment="center">Loading settings...</Text>
            </BlockStack>
          </Card>
        </Page>
      </Frame>
    );
  }

  return (
    <Frame>
      <Page>
        <TitleBar title="3D Printing Setup" />
        
        <BlockStack gap={{ xs: "800", sm: "400" }}>
          {/* Printing Parameters Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h3" variant="headingMd">
                  Printing Parameters
                </Text>
                <Text as="p" variant="bodyMd">
                  Set your base pricing structure for 3D printing services. These rates will be used to calculate quotes automatically.
                </Text>
                <Box padding="400" background="bg-surface-secondary" borderRadius="200">
                  <BlockStack gap="200">
                    <Text variant="headingSm">Quote Formula:</Text>
                    <Text variant="bodyMd">
                      Final Price = Base Price + (Infill % × Infill Rate) + (Wall Thickness × Wall Rate) + (Print Time × Time Rate) + Filament Cost
                    </Text>
                  </BlockStack>
                </Box>
              </BlockStack>
            </Box>
            <Card roundedAbove="sm">
              <FormLayout>
                <TextField
                  label="Base Price ($)"
                  type="number"
                  value={basePrice}
                  onChange={setBasePrice}
                  helpText="Starting price for any 3D print job"
                  prefix="$"
                  min="0"
                  step="0.01"
                />
                <TextField
                  label="Infill Rate ($ per %)"
                  type="number"
                  value={infillMultiplier}
                  onChange={setInfillMultiplier}
                  helpText="Additional cost per infill percentage"
                  prefix="$"
                  min="0"
                  step="0.001"
                />
                <TextField
                  label="Wall Thickness Rate ($ per mm)"
                  type="number"
                  value={wallThicknessMultiplier}
                  onChange={setWallThicknessMultiplier}
                  helpText="Additional cost per mm of wall thickness"
                  prefix="$"
                  min="0"
                  step="0.01"
                />
                <TextField
                  label="Time Rate ($/hour)"
                  type="number"
                  value={timeRate}
                  onChange={setTimeRate}
                  helpText="Hourly rate for printing time"
                  prefix="$"
                  min="0"
                  step="0.01"
                />
              </FormLayout>
            </Card>
          </InlineGrid>

          {smUp ? <Divider /> : null}

          {/* Filament Parameters Section */}
          <InlineGrid columns={{ xs: "1fr", md: "2fr 5fr" }} gap="400">
            <Box
              as="section"
              paddingInlineStart={{ xs: 400, sm: 0 }}
              paddingInlineEnd={{ xs: 400, sm: 0 }}
            >
              <BlockStack gap="400">
                <Text as="h3" variant="headingMd">
                  Filament Parameters
                </Text>
                <Text as="p" variant="bodyMd">
                  Manage your available filament types and their pricing. Each filament type can have different rates based on material costs.
                </Text>
              </BlockStack>
            </Box>
            <Card roundedAbove="sm">
              <BlockStack gap="500">
                {/* Add Filament Form */}
                <BlockStack gap="400">
                  <Text as="h4" variant="headingSm">
                    Add New Filament Type
                  </Text>
                  <FormLayout>
                    <FormLayout.Group>
                      <TextField
                        id="filament-name-field"
                        label="Filament Name"
                        value={newFilament.name}
                        onChange={(value) => setNewFilament({ ...newFilament, name: value })}
                        placeholder="e.g., Premium PLA"
                      />
                      <TextField
                        label="Type"
                        value={newFilament.type}
                        onChange={(value) => setNewFilament({ ...newFilament, type: value })}
                        placeholder="e.g., PLA, ABS, PETG"
                      />
                    </FormLayout.Group>
                    <FormLayout.Group>
                      <TextField
                        label="Color"
                        value={newFilament.color}
                        onChange={(value) => setNewFilament({ ...newFilament, color: value })}
                        placeholder="e.g., Red, Blue, Transparent"
                      />
                      <TextField
                        label="Rate ($/gram)"
                        type="number"
                        value={newFilament.rate}
                        onChange={(value) => setNewFilament({ ...newFilament, rate: value })}
                        placeholder="e.g., 0.030"
                        prefix="$"
                        min="0"
                        step="0.001"
                      />
                    </FormLayout.Group>
                    <ButtonGroup>
                      <Button primary onClick={handleAddFilament}>
                        Add Filament
                      </Button>
                      <Button onClick={handleClearForm}>
                        Clear
                      </Button>
                    </ButtonGroup>
                  </FormLayout>
                </BlockStack>

                <Divider />

                {/* Filaments Table */}
                <BlockStack gap="400">
                  <Text as="h4" variant="headingSm">
                    Available Filaments ({filaments.length} total)
                  </Text>
                  {filaments.length === 0 ? (
                    emptyStateMarkup
                  ) : (
                    <IndexTable
                      resourceName={resourceName}
                      itemCount={filaments.length}
                      selectedItemsCount={
                        allResourcesSelected ? 'All' : selectedResources.length
                      }
                      onSelectionChange={handleSelectionChange}
                      headings={[
                        { title: 'Name' },
                        { title: 'Type' },
                        { title: 'Color' },
                        { title: 'Rate' },
                        { title: 'Status' },
                        { title: 'Actions' },
                      ]}
                    >
                      {rowMarkup}
                    </IndexTable>
                  )}
                </BlockStack>
              </BlockStack>
            </Card>
          </InlineGrid>
        </BlockStack>

        {/* Edit Modal */}
        <Modal
          open={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingFilament(null);
          }}
          title="Edit Filament"
          primaryAction={{
            content: 'Save changes',
            onAction: handleSaveEdit,
          }}
          secondaryActions={[
            {
              content: 'Cancel',
              onAction: () => {
                setIsEditModalOpen(false);
                setEditingFilament(null);
              },
            },
          ]}
        >
          <Modal.Section>
            <FormLayout>
              <TextField
                label="Filament Name"
                value={editFilamentData.name}
                onChange={(value) => setEditFilamentData({ ...editFilamentData, name: value })}
              />
              <TextField
                label="Type"
                value={editFilamentData.type}
                onChange={(value) => setEditFilamentData({ ...editFilamentData, type: value })}
              />
              <TextField
                label="Color"
                value={editFilamentData.color}
                onChange={(value) => setEditFilamentData({ ...editFilamentData, color: value })}
              />
              <TextField
                label="Rate ($/gram)"
                type="number"
                value={editFilamentData.rate}
                onChange={(value) => setEditFilamentData({ ...editFilamentData, rate: value })}
                prefix="$"
                min="0"
                step="0.001"
              />
            </FormLayout>
          </Modal.Section>
        </Modal>

        {/* Page Actions */}
        <PageActions
          primaryAction={{
            content: isSaving ? 'Saving...' : 'Save Settings',
            onAction: handleSaveSettings,
            loading: isSaving,
          }}
          secondaryActions={[
            {
              content: 'Reset to Default',
              onAction: handleResetToDefaults,
            },
          ]}
        />

        {toastMarkup}
      </Page>
    </Frame>
  );
}