import React, { useState } from 'react';
import {
  X, Upload, CheckCircle, AlertCircle
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

// NEW: Import the required file parsers
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

// The component props are updated to include 'user'
const CreateCampaignModal = ({ isOpen, onClose, onSubmit, user }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    message: '',
    instagramUsername: '',
    useDefaultMessage: false,
    file: null,
    columns: {
      username: '',
      message: ''
    }
  });
  const [uploadedData, setUploadedData] = useState(null);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const resetModal = () => {
    setCurrentStep(1);
    setFormData({
      name: '',
      message: '',
      instagramUsername: '',
      useVariations: false,
      file: null,
      columns: {
        username: '',
        message: ''
      }
    });
    setUploadedData(null);
    setErrors({});
    setIsLoading(false);
  };

  const handleClose = () => {
    resetModal(); // First, reset the state
    onClose();    // Then, call the parent's function to hide the modal
  };

  const handleInputChange = (e) => {
    let { name, value, type, checked } = e.target;
    if (name === 'instagramUsername') {
      // 1. Remove any spaces
      value = value.replace(/\s/g, '');
      // 2. Remove any extra '@' symbols
      value = value.replace(/@/g, '');
      // 3. Prepend the single '@' symbol, unless the input is empty
      if (value) {
        value = `@${value}`;
      }
    }
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // --- REPLACED FUNCTION 1: Real File Upload ---
  // This function now actually reads and parses the file.
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFormData(prev => ({ ...prev, file }));
    setIsLoading(true);
    setErrors({});

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = event.target.result;
        let jsonData;
        if (file.name.endsWith('.csv')) {
          Papa.parse(data, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => processFileData(results.data),
          });
        } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          jsonData = XLSX.utils.sheet_to_json(worksheet);
          processFileData(jsonData);
        } else {
          throw new Error("Unsupported file type. Please use .csv or .xlsx.");
        }
      } catch (err) {
        setErrors({ file: err.message });
        setIsLoading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  // NEW HELPER FUNCTION: Processes the data from the file parser.
  const processFileData = (data) => {
    if (!data || !Array.isArray(data) || data.length === 0) {
      setErrors({ file: 'File is empty or could not be read.' });
      setIsLoading(false);
      return;
    }

    // Filter out empty rows (common in new CSVs)
    const filteredData = data.filter(row => Object.values(row).some(val => val && val.toString().trim() !== ''));

    if (filteredData.length === 0) {
      setErrors({ file: 'No valid data found in the file.' });
      setIsLoading(false);
      return;
    }

    const columns = Object.keys(filteredData[0]);

    if (columns.length === 0) {
      setErrors({ file: 'No columns found in the file.' });
      setIsLoading(false);
      return;
    }

    const rows = filteredData.map(row => columns.map(col => row[col]));

    setUploadedData({ columns, rows });
    setIsLoading(false);
    setCurrentStep(2);
  };


  const handleColumnMapping = (columnType, selectedColumn) => {
    setFormData(prev => ({
      ...prev,
      columns: { ...prev.columns, [columnType]: selectedColumn }
    }));
  };

  const validateStep1 = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Campaign name is required';
    }

    if (!formData.message.trim()) {
      newErrors.message = 'Message is required';
    }

    if (!formData.file) {
      newErrors.file = 'Please upload a contact file';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors = {};

    if (!formData.columns.username) {
      newErrors.username = 'Please select the username column';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // This function is updated to work with the real file upload.
  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      // This programmatically clicks the hidden file input to open the file dialog.
      document.getElementById('file-upload').click();
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    setErrors({});

    if (!user) {
      setErrors({ form: "Authentication error. Please log in again." });
      setIsLoading(false);
      return;
    }

    const apiFormData = new FormData();
    apiFormData.append('user_id', user.uid);
    apiFormData.append('campaign_id', formData.name);
    apiFormData.append('file', formData.file);
    apiFormData.append('ig_account_name', formData.instagramUsername);
    apiFormData.append('columns', JSON.stringify({
      username: formData.columns.username,
      message: formData.columns.message || ""
    }));

    // Log FormData content
    console.log("Submitting campaign...");
    for (let pair of apiFormData.entries()) {
      console.log(`${pair[0]}:`, pair[1]);
    }

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/campaigns/create`, {
        method: 'POST',
        body: apiFormData,
      });

      const result = await response.json();

      console.log("Response from backend:", result);

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'An unknown backend error occurred.');
      }

      onSubmit();
      resetModal();
    } catch (err) {
      console.error("Error submitting campaign:", err);
      setErrors({ form: err.message });
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="campaignName">Campaign Name</Label>
        <Input
          id="campaignName"
          name="name"
          type="text"
          placeholder="e.g., Summer Sale Outreach"
          value={formData.name}
          onChange={handleInputChange}
          className={`h-12 ${errors.name ? 'border-destructive' : ''}`}
        />
        {errors.name && (
          <p className="text-sm text-destructive">{errors.name}</p>
        )}
      </div>


      <div className="space-y-2">
        <Label htmlFor="instagramUsername">Instagram Username</Label>
        <Input
          id="instagramUsername"
          name="instagramUsername" // <-- Must match the state property
          type="text"
          placeholder="@your_username"
          value={formData.instagramUsername}
          onChange={handleInputChange} // Your existing function handles this perfectly
          className={`h-12 ${errors.instagramUsername ? 'border-destructive' : ''}`}
        />
        {errors.instagramUsername && (
          <p className="text-sm text-destructive">{errors.instagramUsername}</p>
        )}
        <p className="text-xs text-muted-foreground">
          The account you will use to send the DMs.
        </p>
      </div>



      {/* --- NEW CHECKBOX LOGIC --- */}
      <div className="space-y-4">
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="useDefaultMessage" // <-- Changed ID
            name="useDefaultMessage" // <-- Changed Name
            checked={formData.useDefaultMessage} // <-- Use new state property
            onChange={handleInputChange}
            className="rounded border-border"
          />
          <Label htmlFor="useDefaultMessage" className="text-sm">
            Use a single(default) message for all leads
          </Label>
        </div>
        <p className="text-xs text-muted-foreground pl-6">
          If unchecked, messages will be taken from your uploaded file.
        </p>
      </div>

      {/* --- NEW CONDITIONAL MESSAGE FIELD --- */}
      {/* This entire block will only appear if the checkbox is checked */}
      {formData.useDefaultMessage && (
        <div className="space-y-2 animate-in fade-in">
          <Label htmlFor="message">Default Message to Send</Label>
          <Textarea
            id="message"
            name="message"
            placeholder="Hi there! I wanted to reach out about..."
            value={formData.message}
            onChange={handleInputChange}
            className={`min-h-[120px] ${errors.message ? 'border-destructive' : ''}`}
          />
          {errors.message && (
            <p className="text-sm text-destructive">{errors.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            You can use variables like {'{first_name}'} or {'{company}'} for personalization.
          </p>
        </div>
      )}

      <div className="space-y-2">
        <Label>Upload Contact List</Label>
        <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
            id="file-upload"
          />
          <label htmlFor="file-upload" className="cursor-pointer">
            <Upload className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium mb-2">
              {formData.file ? formData.file.name : 'Upload CSV or Excel file'}
            </p>
            <p className="text-sm text-muted-foreground">
              Drag and drop or click to browse
            </p>
          </label>
        </div>
        {errors.file && (
          <p className="text-sm text-destructive">{errors.file}</p>
        )}
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">File Uploaded Successfully!</h3>
        <p className="text-muted-foreground">
          Found {uploadedData?.rows?.length || 0} contacts. Now map your columns.
        </p>
      </div>

      <div className="bg-muted/50 rounded-lg p-4">
        <h4 className="font-medium mb-3">Available Columns:</h4>
        <div className="flex flex-wrap gap-2">
          {uploadedData?.columns?.map((column, index) => (
            <span
              key={index}
              className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm"
            >
              {column}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Instagram Username Column *</Label>
          <select
            value={formData.columns.username}
            onChange={(e) => handleColumnMapping('username', e.target.value)}
            className={`w-full h-12 px-3 rounded-md border bg-background ${errors.username ? 'border-destructive' : 'border-border'}`}
          >
            <option value="">Select column...</option>
            {uploadedData?.columns?.map((column, index) => (
              <option key={index} value={column}>{column}</option>
            ))}
          </select>
          {errors.username && (
            <p className="text-sm text-destructive">{errors.username}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Message Column (optional)</Label>
          <select
            value={formData.columns.message}
            onChange={(e) => handleColumnMapping('message', e.target.value)}
            className="w-full h-12 px-3 rounded-md border border-border bg-background"
          >
            <option value="">Select column...</option>
            {uploadedData?.columns?.map((column, index) => (
              <option key={index} value={column}>{column}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            If selected, this will override the default message for personalization
          </p>
        </div>
      </div>

      {/* Preview */}
      <div className="bg-muted/50 rounded-lg p-4">
        <h4 className="font-medium mb-3">Preview (first 3 rows):</h4>
        <div className="space-y-2 text-sm">
          {uploadedData?.rows?.slice(0, 3).map((row, index) => (
            <div key={index} className="flex items-center space-x-4 p-2 bg-background rounded">
              <span className="font-medium">
                {formData.columns.username ? row[uploadedData.columns.indexOf(formData.columns.username)] : 'N/A'}
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground truncate">
                {formData.columns.message ? row[uploadedData.columns.indexOf(formData.columns.message)] : formData.message}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="text-center space-y-6">
      <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
      <div>
        <h3 className="text-2xl font-bold mb-2">Campaign Ready!</h3>
        <p className="text-muted-foreground">
          Your campaign "{formData.name}" has been created successfully.
        </p>
      </div>

      <div className="bg-muted/50 rounded-lg p-6 text-left">
        <h4 className="font-semibold mb-4">Campaign Summary:</h4>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Name:</span>
            <span className="font-medium">{formData.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Contacts:</span>
            <span className="font-medium">{uploadedData?.rows?.length || 0}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Status:</span>
            <span className="text-yellow-500 font-medium">Pending</span>
          </div>
        </div>
      </div>

      <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-500 mt-0.5" />
          <div className="text-left">
            <p className="text-sm font-medium text-blue-500 mb-1">Next Steps:</p>
            <p className="text-sm text-muted-foreground">
              Connect an Instagram account to this campaign to start sending messages.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-card rounded-2xl shadow-2xl border border-border glass-effect fade-in flex flex-col">
        <button onClick={handleClose} className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted transition-colors z-10"><X className="w-5 h-5" /></button>
        <div className="p-8 pb-4 flex-shrink-0">
          <div className="text-center mb-6">
            <h2 className="text-3xl font-bold gradient-text mb-2">Create New Campaign</h2>
            <p className="text-muted-foreground">Step {currentStep} of 3</p>
          </div>
          <div className="mb-4">
            <div className="flex justify-between mb-2">
              <span className={`text-sm ${currentStep >= 1 ? 'text-primary' : 'text-muted-foreground'}`}>Campaign Details</span>
              <span className={`text-sm ${currentStep >= 2 ? 'text-primary' : 'text-muted-foreground'}`}>Column Mapping</span>
              <span className={`text-sm ${currentStep >= 3 ? 'text-primary' : 'text-muted-foreground'}`}>Review</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2"><div className="bg-primary h-2 rounded-full transition-all duration-500" style={{ width: `${((currentStep - 1) / 2) * 100}%` }}></div></div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-8 pb-4">
          {isLoading && currentStep === 1 && <div className="text-center p-8">Processing file...</div>}
          {!isLoading && currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
        </div>
        <div className="p-8 pt-4 border-t border-border flex-shrink-0">
          <div className="flex justify-between">
            <Button variant="outline" onClick={currentStep === 1 ? handleClose : handleBack} className="h-12 px-6" disabled={isLoading}>
              {currentStep === 1 ? 'Cancel' : 'Back'}
            </Button>
            <div className="space-x-4">
              {currentStep < 3 ? (
                <Button onClick={handleNext} className="h-12 px-6 glow-effect">
                  {currentStep === 1 ? 'Upload & Continue' : 'Continue'}
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={isLoading} className="h-12 px-6 glow-effect pulse-glow">
                  {isLoading ? 'Creating...' : 'Create Campaign'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateCampaignModal;