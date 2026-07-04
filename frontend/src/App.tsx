import { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { ViewerPane } from './components/ViewerPane';
import { ConsolePane } from './components/ConsolePane';
import { WritingCoach } from './components/WritingCoach';
import { api } from './utils/api';
import type { StatsResponse, QuerySource, QueryResponse } from './utils/api';

function App() {
  // Navigation & Page State
  const [activeView, setActiveView] = useState<'rag' | 'coach'>('rag');
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [activePage, setActivePage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(4); // Default is 4 pages for mock document
  const [selectedSource, setSelectedSource] = useState<QuerySource | null>(null);

  // Hyperparameters
  const [temperature, setTemperature] = useState<number>(0.2);
  const [topK, setTopK] = useState<number>(5);
  const [alpha, setAlpha] = useState<number>(0.3); // Default hybrid search alpha balance

  // System & Connection State
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);
  const [stats, setStats] = useState<StatsResponse | null>(null);

  // Ingestion State
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [ingestStep, setIngestStep] = useState<number>(0); // 0: idle, 1: upload, 2: chunk, 3: embed, 4: index
  const [activeUploadMeta, setActiveUploadMeta] = useState<{
    filename: string;
    totalPages: number;
    totalChunks: number;
    totalTokens: number;
    chunkingMethod: string;
  } | null>(null);

  // Streaming state for terminal RAG console
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

  // Theme State ('dark' | 'light')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('theme');
    return (saved === 'light' || saved === 'dark') ? saved : 'dark';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Connection heartbeats (Check status every 5 seconds)
  useEffect(() => {
    const checkConnection = async () => {
      const isOnline = await api.checkHealth();
      setIsBackendConnected(isOnline);
      if (isOnline) {
        try {
          const metrics = await api.getStats();
          setStats(metrics);
        } catch (err) {
          console.error("Failed to fetch initial stats:", err);
        }
      }
    };

    checkConnection();
    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, []);

  // Handle PDF file upload and semantic ingestion pipeline simulation
  const handleFileUpload = async (file: File) => {
    if (isIngesting) return;

    setActiveFile(file);
    setIsIngesting(true);
    setIngestStep(1); // Uploading
    setActiveUploadMeta(null);

    try {
      // Step 1: Send request to FastAPI backend
      const result = await api.uploadPdf(file, (percent) => {
        if (percent >= 80) {
          // Transition to chunking phase when request finishes transmitting
          setIngestStep(2);
        }
      });

      // Step 2-4: Run visual micro-steppers for user engagement
      setTimeout(() => {
        setIngestStep(3); // Embeddings
        setTimeout(() => {
          setIngestStep(4); // ChromaDB index
          setTimeout(() => {
            setIsIngesting(false);
            setActiveUploadMeta({
              filename: result.filename,
              totalPages: result.total_pages,
              totalChunks: result.total_chunks,
              totalTokens: result.total_tokens_indexed,
              chunkingMethod: result.chunking_method
            });
            // Update stats counter
            api.getStats().then(setStats).catch(console.error);
          }, 600);
        }, 800);
      }, 800);

    } catch (err: any) {
      console.error("Ingestion failed:", err);
      setIsIngesting(false);
      setIngestStep(0);
      alert(`INGESTION_FAILED: ${err.message || 'File upload failed.'}`);
    }
  };

  const handleQuerySubmit = async (query: string, searchMode: string, nResults: number): Promise<QueryResponse> => {
    // Simply proxy to the API wrapper
    return api.query(query, searchMode, nResults);
  };

  return (
    <div className="flex h-screen w-screen dark:bg-zinc-950 bg-zinc-50 dark:text-zinc-50 text-zinc-900 overflow-hidden font-sans select-none transition-colors duration-150">
      {/* Sidebar Panel */}
      <Sidebar
        isBackendConnected={isBackendConnected}
        stats={stats}
        temperature={temperature}
        setTemperature={setTemperature}
        topK={topK}
        setTopK={setTopK}
        alpha={alpha}
        setAlpha={setAlpha}
        onFileUpload={handleFileUpload}
        isIngesting={isIngesting}
        ingestStep={ingestStep}
        activeUploadMeta={activeUploadMeta}
        activeView={activeView}
        setActiveView={setActiveView}
        theme={theme}
        setTheme={setTheme}
      />

      {/* Main Multi-Pane Layout */}
      <div className="flex-1 flex overflow-hidden">
        {activeView === 'rag' ? (
          <>
            {/* Split Viewer Pane (Center) */}
            <ViewerPane
              activeFile={activeFile}
              activePage={activePage}
              setActivePage={setActivePage}
              totalPages={totalPages}
              setTotalPages={setTotalPages}
              selectedSource={selectedSource}
            />

            {/* RAG Interactive Console (Right) */}
            <ConsolePane
              onQuerySubmit={handleQuerySubmit}
              isStreaming={isStreaming}
              setIsStreaming={setIsStreaming}
              selectedSource={selectedSource}
              setSelectedSource={setSelectedSource}
            />
          </>
        ) : (
          /* Writing Coach Tab (Full Center-Right) */
          <WritingCoach />
        )}
      </div>
    </div>
  );
}

export default App;
