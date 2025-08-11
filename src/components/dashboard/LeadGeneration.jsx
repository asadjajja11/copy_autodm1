import React, { useState, useEffect } from 'react';
import {
  Search,
  Download,
  Users,
  Target,
  TrendingUp,
  Play,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Clock,
  Zap,
  BarChart3,
  Sparkles,
  ArrowRight,
  Database,
  Trash2 
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

const LeadGeneration = ({ user }) => {
  const [searchParams, setSearchParams] = useState({
    category: '',
    numberOfLeads: 100
  });
  const [currentJobId, setCurrentJobId] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchHistory, setSearchHistory] = useState([]);
  const [progress, setProgress] = useState(0);
  const [currentStatus, setCurrentStatus] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);

  useEffect(() => {
    loadSearchHistory();
  }, []);

  useEffect(() => {
    if (!currentJobId) return;

    // Start polling every 5 seconds
    const intervalId = setInterval(async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/scrape-leads/status/${currentJobId}`);
        if (!response.ok) {
          throw new Error("Server not responding to status check.");
        }
        const data = await response.json();

        // Update the UI with the latest progress from the backend
        setCurrentStatus(data.message);
        setProgress(data.progress);

        // Check if the job is finished
        if (data.status === 'completed' || data.status === 'failed') {
          clearInterval(intervalId); // Stop polling
          setIsSearching(false);
          setCurrentJobId(null);

          if (data.status === 'completed') {
            const fullDownloadUrl = `${import.meta.env.VITE_API_URL}/${data.result.file_path}`;
            setDownloadUrl(fullDownloadUrl);

            // Update history with the final result
            const updatedHistory = searchHistory.map(h =>
              h.id === currentJobId ? { ...h, status: 'completed', results: data.result.lead_count, downloadUrl: fullDownloadUrl } : h
            );
            setSearchHistory(updatedHistory);
            saveSearchHistory(updatedHistory);
          } else {
            // Update history to show 'failed'
            const updatedHistory = searchHistory.map(h =>
              h.id === currentJobId ? { ...h, status: 'failed' } : h
            );
            setSearchHistory(updatedHistory);
            saveSearchHistory(updatedHistory);
          }
        }
      } catch (error) {
        console.error("Polling error:", error);
        setCurrentStatus("Error: Could not get status updates.");
        clearInterval(intervalId); // Stop polling on error
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(intervalId); // Cleanup function
  }, [currentJobId, searchHistory]);
  const loadSearchHistory = () => {
    const saved = localStorage.getItem('leadGenHistory');
    if (saved) {
      try {
        setSearchHistory(JSON.parse(saved));
      } catch (error) {
        console.error('Error loading search history:', error);
      }
    }
  };

  const saveSearchHistory = (newHistory) => {
    localStorage.setItem('leadGenHistory', JSON.stringify(newHistory));
  };

  // Stats based on search history
  const stats = [
    {
      title: "Total Leads Generated",
      value: searchHistory.reduce((sum, search) => sum + (search.results || 0), 0).toLocaleString(),
      icon: <Users className="w-4 h-4 sm:w-6 sm:h-6" />,
      color: "text-primary",
      bgColor: "bg-primary/10"
    },
    {
      title: "Active Searches",
      value: searchHistory.filter(s => s.status === 'processing').length.toString(),
      icon: <Search className="w-4 h-4 sm:w-6 sm:h-6" />,
      color: "text-accent",
      bgColor: "bg-accent/10"
    },
    {
      title: "Success Rate",
      value: searchHistory.length > 0 ?
        `${Math.round((searchHistory.filter(s => s.status === 'completed').length / searchHistory.length) * 100)}%` :
        "0%",
      icon: <TrendingUp className="w-4 h-4 sm:w-6 sm:h-6" />,
      color: "text-green-500",
      bgColor: "bg-green-500/10"
    },
    {
      title: "Categories Explored",
      value: new Set(searchHistory.map(s => s.params?.category)).size.toString(),
      icon: <Target className="w-4 h-4 sm:w-6 sm:h-6" />,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10"
    }
  ];

  const handleInputChange = (field, value) => {
    setSearchParams(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // REPLACE your old handleSearch function with this
  const handleSearch = async () => {
    if (!searchParams.category || !searchParams.numberOfLeads) {
      alert('Please fill in all required fields');
      return;
    }

    setIsSearching(true);
    setProgress(0);
    setCurrentStatus('Initializing search...');
    setDownloadUrl(null);
    setCurrentJobId(null);

    const newSearch = {
      id: `temp-${Date.now()}`,
      params: { ...searchParams },
      timestamp: new Date(),
      results: 0,
      status: 'processing'
    };
    const updatedHistory = [...searchHistory, newSearch];
    setSearchHistory(updatedHistory);
    saveSearchHistory(updatedHistory);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/scrape-leads/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // All data, including user_id, is sent in the body
        body: JSON.stringify({
          search_query: searchParams.category,
          search_limit: searchParams.numberOfLeads,
          user_id: user.uid // <-- Sending the user_id from the frontend
        }),
      });

      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

      const data = await response.json();

      if (data.status === 'success' && data.job_id) {
        // Replace temp history item with real job ID
        const finalHistory = updatedHistory.map(h =>
          h.id === newSearch.id ? { ...h, id: data.job_id } : h
        );
        setSearchHistory(finalHistory);
        saveSearchHistory(finalHistory);

        setCurrentJobId(data.job_id); // This will trigger the useEffect to start polling
      } else {
        throw new Error(data.message || 'Backend did not return a job ID.');
      }

    } catch (error) {
      console.error('Error starting search:', error);
      setCurrentStatus(`Error: ${error.message}`);
      setIsSearching(false);
      // Mark the temp history item as failed
      const finalHistory = updatedHistory.map(h =>
        h.id === newSearch.id ? { ...h, status: 'failed' } : h
      );
      setSearchHistory(finalHistory);
      saveSearchHistory(finalHistory);
    }
  };

// In LeadGeneration.jsx

const handleDownload = async (url) => {
  console.log(`Attempting to download from: ${url}`);
  try {
    // 1. Fetch the file data from the backend URL.
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Network response was not ok: ${response.statusText}`);
    }

    // 2. Get the file's raw data as a Blob.
    const blob = await response.blob();

    // 3. Create a temporary, safe URL for this in-memory Blob.
    const blobUrl = window.URL.createObjectURL(blob);

    // 4. Use this safe URL to trigger the download.
    const link = document.createElement('a');
    link.href = blobUrl;
    
    // Extract the original filename from the full URL
    const filename = url.substring(url.lastIndexOf('/') + 1);
    link.download = filename || `leads_${Date.now()}.csv`;
    
    document.body.appendChild(link);
    link.click();
    
    // 5. Clean up by removing the link and revoking the temporary URL.
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);

  } catch (error) {
    console.error('Error downloading file:', error);
    alert('Failed to download file. Please check the console for details.');
  }
};
  const handleDeleteHistory = (idToDelete) => {
    const isConfirmed = window.confirm("Are you sure you want to delete this search from your history?");
    if (isConfirmed) {
      const updatedHistory = searchHistory.filter(search => search.id !== idToDelete);
      setSearchHistory(updatedHistory);
      saveSearchHistory(updatedHistory);
    }
  };
  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString();
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="space-y-4 sm:space-y-8">
        {/* Header Section */}
        <div className="text-center space-y-2 sm:space-y-4 fade-in">
          <div className="inline-flex items-center space-x-2 bg-primary/10 px-3 py-1 sm:px-4 sm:py-2 rounded-full">
            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            <span className="text-primary font-medium text-sm sm:text-base">AI-Powered Lead Generation</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold gradient-text">
            Instagram Lead Generator
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground max-w-2xl mx-auto px-4">
            Discover and extract high-quality leads from Instagram using advanced Apify scraping technology
          </p>
        </div>
      </div>
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="bg-card rounded-lg sm:rounded-xl p-3 sm:p-6 border border-border glass-effect card-hover fade-in"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-muted-foreground mb-1">{stat.title}</p>
                <p className="text-lg sm:text-2xl font-bold">{stat.value}</p>
              </div>
              <div className={`p-2 sm:p-3 rounded-lg ${stat.bgColor} ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Search Interface */}
      <div className="bg-card rounded-xl sm:rounded-2xl border border-border glass-effect overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 to-accent/10 p-4 sm:p-6 border-b border-border">
          <div className="flex items-center space-x-3 mb-2">
            <div className="p-2 bg-primary/20 rounded-lg">
              <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">Lead Generation Studio</h2>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground">
            Configure your search parameters and let our AI find the perfect leads for your business
          </p>
        </div>

        <div className="p-4 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Left Column - Configuration */}
            <div className="space-y-4 sm:space-y-6">
              <div className="space-y-4">
                <div className="flex items-center space-x-2 mb-4">
                  <Target className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                  <h3 className="text-base sm:text-lg font-semibold">Target Configuration</h3>
                </div>

                {/* Category Input - Changed to text input */}
                <div className="space-y-3">
                  <Label htmlFor="category" className="text-sm sm:text-base font-medium">
                    Lead Category *
                  </Label>
                  <div className="relative">
                    <Input
                      id="category"
                      type="text"
                      value={searchParams.category}
                      onChange={(e) => handleInputChange('category', e.target.value)}
                      className="h-12 sm:h-14 text-base sm:text-lg pl-10 sm:pl-12"
                      placeholder="Enter category (e.g., fitness coach, food blogger)"
                    />
                    <Target className="absolute left-3 sm:left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Enter any category you want to target (e.g., fitness coach, travel blogger, tech reviewer)
                  </p>
                </div>

                {/* Number of Leads */}
                <div className="space-y-3">
                  <Label htmlFor="numberOfLeads" className="text-sm sm:text-base font-medium">
                    Number of Leads *
                  </Label>
                  <div className="relative">
                    <Input
                      id="numberOfLeads"
                      type="number"
                      min="10"
                      max="1000"
                      value={searchParams.numberOfLeads}
                      onChange={(e) => handleInputChange('numberOfLeads', parseInt(e.target.value) || 0)}
                      className="h-12 sm:h-14 text-base sm:text-lg pl-10 sm:pl-12"
                      placeholder="Enter number of leads"
                    />
                    <Database className="absolute left-3 sm:left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm text-muted-foreground">
                    <span>Minimum: 10 leads</span>
                    <span>Maximum: 1,000 leads</span>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="space-y-3">
                  <Label className="text-sm sm:text-base font-medium">Quick Presets</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {[100, 250, 500].map((preset) => (
                      <Button
                        key={preset}
                        variant={searchParams.numberOfLeads === preset ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleInputChange('numberOfLeads', preset)}
                        className="h-8 sm:h-10 text-xs sm:text-sm"
                      >
                        {preset} leads
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Preview & Action */}
            <div className="space-y-4 sm:space-y-6">
              <div className="bg-muted/30 rounded-xl p-4 sm:p-6 border border-border">
                <div className="flex items-center space-x-2 mb-4">
                  <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-accent" />
                  <h3 className="text-base sm:text-lg font-semibold">Search Preview</h3>
                </div>

                {searchParams.category && searchParams.numberOfLeads ? (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                      <span className="text-xs sm:text-sm text-muted-foreground">Target:</span>
                      <span className="font-medium text-sm sm:text-base">{searchParams.category}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                      <span className="text-xs sm:text-sm text-muted-foreground">Leads:</span>
                      <span className="font-medium text-sm sm:text-base">{searchParams.numberOfLeads.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                      <span className="text-xs sm:text-sm text-muted-foreground">Est. Time:</span>
                      <span className="font-medium text-sm sm:text-base">{Math.ceil(searchParams.numberOfLeads / 50)} minutes</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 sm:py-8 text-muted-foreground">
                    <Search className="w-8 h-8 sm:w-12 sm:h-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm sm:text-base">Configure your search parameters to see preview</p>
                  </div>
                )}
              </div>

              {/* Action Button */}
              <Button
                onClick={handleSearch}
                disabled={isSearching || !searchParams.category || !searchParams.numberOfLeads}
                className="w-full h-12 sm:h-14 text-base sm:text-lg glow-effect pulse-glow"
                size="lg"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 animate-spin" />
                    Generating Leads...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3" />
                    Start Lead Generation
                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 ml-2 sm:ml-3" />
                  </>
                )}
              </Button>

              {/* Download Button */}
              {downloadUrl && (
                <Button
                  onClick={() => handleDownload(downloadUrl)}
                  variant="outline"
                  className="w-full h-10 sm:h-12 border-green-500 text-green-500 hover:bg-green-500 hover:text-white"
                >
                  <Download className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                  Download CSV Results
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Section */}
      {isSearching && (
        <div className="bg-card rounded-xl border border-border glass-effect p-4 sm:p-6 fade-in">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base sm:text-lg font-semibold">Generation Progress</h3>
            <span className="text-xs sm:text-sm text-muted-foreground">{Math.round(progress)}%</span>
          </div>

          <div className="w-full bg-muted rounded-full h-2 sm:h-3 mb-4 overflow-hidden">
            <div
              className="bg-gradient-to-r from-primary to-accent h-full transition-all duration-500 ease-out rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center space-x-2 text-xs sm:text-sm text-muted-foreground">
            <RefreshCw className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" />
            <span>{currentStatus}</span>
          </div>

          {/* Cancel Button */}
          <div className="mt-4 text-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsSearching(false);
                setProgress(0);
                setCurrentStatus('');
              }}
              className="text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground text-xs sm:text-sm"
            >
              Cancel Search
            </Button>
          </div>
        </div>
      )}

      {/* Search History */}
      {searchHistory.length > 0 && (
        <div className="bg-card rounded-xl border border-border glass-effect">
          <div className="p-4 sm:p-6 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg sm:text-xl font-bold">Recent Generations</h3>
                <p className="text-sm sm:text-base text-muted-foreground">Your lead generation history</p>
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                {searchHistory.length} total searches
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <div className="space-y-3 sm:space-y-4">
              {searchHistory.slice(-10).reverse().map((search) => (
                <div
                  key={search.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-4 bg-muted/30 rounded-lg border border-border hover:bg-muted/50 transition-colors space-y-2 sm:space-y-0"
                >
                  <div className="flex items-center space-x-3 sm:space-x-4">
                    <div className="w-8 h-8 sm:w-12 sm:h-12 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                      {search.status === 'completed' ? (
                        <CheckCircle className="w-4 h-4 sm:w-6 sm:h-6 text-green-500" />
                      ) : search.status === 'processing' ? (
                        <Clock className="w-4 h-4 sm:w-6 sm:h-6 text-yellow-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 sm:w-6 sm:h-6 text-red-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-semibold text-sm sm:text-base truncate">
                        {search.params.category}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
                        <span>{search.results} leads</span>
                        <span>{formatTimestamp(search.timestamp)}</span>
                        <span className="capitalize">{search.status}</span>
                      </div>
                    </div>
                  </div>

                  {search.downloadUrl && search.status === 'completed' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDownload(search.downloadUrl)}
                      className="text-primary hover:text-primary/80 text-xs sm:text-sm w-full sm:w-auto"
                    >
                      <Download className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                      Download
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteHistory(search.id)}
                    className="text-muted-foreground hover:text-destructive w-8 h-8"
                    title="Delete from history"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeadGeneration;
