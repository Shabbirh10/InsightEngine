import React, { useRef } from 'react';
import { Upload, HelpCircle, HardDrive, Sliders, Database, Activity, Sun, Moon } from 'lucide-react';
import type { StatsResponse } from '../utils/api';

interface SidebarProps {
  isBackendConnected: boolean;
  stats: StatsResponse | null;
  temperature: number;
  setTemperature: (val: number) => void;
  topK: number;
  setTopK: (val: number) => void;
  alpha: number;
  setAlpha: (val: number) => void;
  onFileUpload: (file: File) => void;
  isIngesting: boolean;
  ingestStep: number;
  activeUploadMeta: {
    filename: string;
    totalPages: number;
    totalChunks: number;
    totalTokens: number;
    chunkingMethod: string;
  } | null;
  activeView: 'rag' | 'coach';
  setActiveView: (view: 'rag' | 'coach') => void;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isBackendConnected,
  stats,
  temperature,
  setTemperature,
  topK,
  setTopK,
  alpha,
  setAlpha,
  onFileUpload,
  isIngesting,
  ingestStep,
  activeUploadMeta,
  activeView,
  setActiveView,
  theme,
  setTheme
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'application/pdf') {
        onFileUpload(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Convert alpha to semantic vs keyword percentage
  const semanticPercent = Math.round((1 - alpha) * 100);
  const keywordPercent = Math.round(alpha * 100);

  return (
    <div className="w-80 h-full dark:bg-zinc-900 bg-zinc-100 dark:border-zinc-800 border-zinc-200 border-r flex flex-col justify-between select-none transition-colors duration-150">
      {/* Top Section */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b dark:border-zinc-800 border-zinc-200 pb-4">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded bg-emerald-500 flex items-center justify-center font-mono font-bold text-zinc-950 text-sm">
              IE
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight dark:text-zinc-100 text-zinc-900">InsightEngine</h1>
              <p className="text-[10px] font-mono dark:text-zinc-500 text-zinc-400">v1.2.0-core</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-1 rounded dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 dark:text-zinc-400 text-zinc-600 dark:hover:text-zinc-200 hover:text-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-all cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Connection Indicator */}
            <div className="flex items-center space-x-1.5 dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 px-2 py-0.5 rounded text-[10px] font-mono">
              <span className={`w-1.5 h-1.5 rounded-full ${isBackendConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className={isBackendConnected ? 'text-emerald-500 font-bold' : 'text-red-500 font-bold'}>
                {isBackendConnected ? 'SYS_ONLINE' : 'SYS_OFFLINE'}
              </span>
            </div>
          </div>
        </div>

        {/* View Selection (Technical tab bar) */}
        <div className="grid grid-cols-2 p-1 dark:bg-zinc-950 bg-zinc-200/50 border dark:border-zinc-800 border-zinc-200 rounded">
          <button
            onClick={() => setActiveView('rag')}
            className={`py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'rag'
                ? 'dark:bg-zinc-900 bg-white border dark:border-zinc-800 border-zinc-200/80 dark:text-zinc-100 text-zinc-900 shadow-sm'
                : 'dark:text-zinc-400 text-zinc-600 dark:hover:text-zinc-200 hover:text-zinc-900'
            }`}
          >
            RAG Console
          </button>
          <button
            onClick={() => setActiveView('coach')}
            className={`py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'coach'
                ? 'dark:bg-zinc-900 bg-white border dark:border-zinc-800 border-zinc-200/80 dark:text-zinc-100 text-zinc-900 shadow-sm'
                : 'dark:text-zinc-400 text-zinc-600 dark:hover:text-zinc-200 hover:text-zinc-900'
            }`}
          >
            Writing Coach
          </button>
        </div>

        {/* Document Ingestion & Repository */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 dark:text-zinc-300 text-zinc-700 font-mono text-[11px] font-bold uppercase tracking-wider">
              <Upload className="w-3.5 h-3.5" />
              <span>Data Ingest</span>
            </div>
          </div>

          {/* Drag & Drop File Input */}
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="group border border-dashed dark:border-zinc-800 border-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-700 dark:bg-zinc-950 bg-white p-4 rounded text-center cursor-pointer transition-all duration-150 relative shadow-sm"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf"
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center space-y-2">
              <Upload className="w-5 h-5 dark:text-zinc-500 text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors" />
              <div className="text-sm dark:text-zinc-300 text-zinc-700 font-semibold">Select technical PDF or drag here</div>
              <div className="text-[10px] dark:text-zinc-600 text-zinc-400 font-mono">SUPPORTED: PDF_ONLY (MAX 50MB)</div>
            </div>
          </div>

          {/* Ingestion Stepper Animation */}
          {(isIngesting || activeUploadMeta) && (
            <div className="dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 rounded p-3.5 space-y-3 font-mono text-xs shadow-sm">
              <div className="text-[10px] dark:text-zinc-500 text-zinc-400 border-b dark:border-zinc-900 border-zinc-100 pb-1.5 flex justify-between items-center">
                <span>INGESTION_PIPELINE</span>
                {isIngesting && <span className="text-orange-500 animate-pulse font-bold">PROCESSING...</span>}
                {!isIngesting && <span className="text-emerald-500 font-bold">COMPLETED</span>}
              </div>

              <div className="space-y-2">
                {[
                  { label: 'Upload PDF to Server', step: 1 },
                  { label: 'Semantic Partitioning', step: 2 },
                  { label: 'Embedding Generation', step: 3 },
                  { label: 'ChromaDB Index Sync', step: 4 },
                ].map((item) => {
                  let statusColor = 'dark:text-zinc-600 text-zinc-400';
                  let dotStyle = 'dark:bg-zinc-800 bg-zinc-200';

                  if (ingestStep > item.step) {
                    statusColor = 'dark:text-zinc-400 text-zinc-600';
                    dotStyle = 'bg-emerald-500';
                  } else if (ingestStep === item.step) {
                    statusColor = 'dark:text-zinc-200 text-zinc-900 font-semibold';
                    dotStyle = 'bg-orange-500 animate-ping';
                  }

                  return (
                    <div key={item.step} className="flex items-center space-x-2">
                      <div className="relative flex items-center justify-center w-3 h-3">
                        <span className={`w-2 h-2 rounded-full ${dotStyle}`} />
                        {ingestStep === item.step && (
                          <span className="absolute w-2 h-2 rounded-full bg-orange-500 opacity-75" />
                        )}
                      </div>
                      <span className={statusColor}>{item.label}</span>
                    </div>
                  );
                })}
              </div>

              {activeUploadMeta && !isIngesting && (
                <div className="mt-2 pt-2 border-t dark:border-zinc-900 border-zinc-100 space-y-1 dark:text-zinc-400 text-zinc-600 text-[10px]">
                  <div className="dark:text-zinc-500 text-zinc-400 truncate" title={activeUploadMeta.filename}>
                    FILE: <span className="dark:text-zinc-300 text-zinc-800 font-sans font-bold">{activeUploadMeta.filename}</span>
                  </div>
                  <div>PAGES: <span className="dark:text-zinc-300 text-zinc-800 font-bold">{activeUploadMeta.totalPages}</span></div>
                  <div>CHUNKS: <span className="dark:text-zinc-300 text-zinc-800 font-bold">{activeUploadMeta.totalChunks}</span></div>
                  <div>TOKENS: <span className="dark:text-zinc-300 text-zinc-800 font-bold">{activeUploadMeta.totalTokens.toLocaleString()}</span></div>
                  <div>ALGO: <span className="dark:text-zinc-300 text-zinc-800 font-extrabold uppercase">{activeUploadMeta.chunkingMethod}</span></div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Global Statistics */}
        <div className="space-y-2">
          <div className="flex items-center space-x-1.5 dark:text-zinc-300 text-zinc-700 font-mono text-[11px] font-bold uppercase tracking-wider">
            <Database className="w-3.5 h-3.5" />
            <span>Store Statistics</span>
          </div>

          <div className="grid grid-cols-2 gap-2 dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 p-3 rounded dark:text-zinc-400 text-zinc-600 font-mono text-xs shadow-sm">
            <div className="border-r dark:border-zinc-900 border-zinc-100 pr-2">
              <span className="text-[10px] dark:text-zinc-500 text-zinc-400 block font-semibold">DB_COLLECTIONS</span>
              <span className="dark:text-zinc-200 text-zinc-800 font-bold text-sm">
                {stats ? stats.total_documents : 0} <span className="text-[9px] font-normal text-zinc-500">chunks</span>
              </span>
            </div>
            <div className="pl-2">
              <span className="text-[10px] dark:text-zinc-500 text-zinc-400 block font-semibold">TOTAL_TOKENS</span>
              <span className="dark:text-zinc-200 text-zinc-800 font-bold text-sm">
                {stats ? stats.total_tokens_indexed.toLocaleString() : '0'}
              </span>
            </div>
          </div>
        </div>

        {/* Tuning Parameters Panel */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-t dark:border-zinc-800 border-zinc-200 pt-4">
            <div className="flex items-center space-x-1.5 dark:text-zinc-300 text-zinc-700 font-mono text-[11px] font-bold uppercase tracking-wider">
              <Sliders className="w-3.5 h-3.5" />
              <span>Hyperparameters</span>
            </div>
          </div>

          {/* Sliders Container Cards (Legible light/dark theme card options) */}
          <div className="space-y-3">
            {/* Temperature Slider */}
            <div className="dark:bg-zinc-950 bg-white border dark:border-zinc-850 border-zinc-200/80 p-3 rounded space-y-2 shadow-sm">
              <div className="flex justify-between font-mono text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1 cursor-help" title="Controls randomness of output generation">
                  llm_temperature
                  <HelpCircle className="w-3.5 h-3.5 dark:text-zinc-650 text-zinc-400" />
                </span>
                <span className="text-emerald-500 dark:text-emerald-400 font-bold">{temperature.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-full h-1.5 dark:bg-zinc-900 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <div className="flex justify-between text-[9px] dark:text-zinc-600 text-zinc-400 font-mono">
                <span>0.0 (DETERMINISTIC)</span>
                <span>1.0 (CREATIVE)</span>
              </div>
            </div>

            {/* Top K Slider */}
            <div className="dark:bg-zinc-950 bg-white border dark:border-zinc-850 border-zinc-200/80 p-3 rounded space-y-2 shadow-sm">
              <div className="flex justify-between font-mono text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1 cursor-help" title="Number of documents/chunks to fetch for RAG context">
                  retrieval_top_k
                  <HelpCircle className="w-3.5 h-3.5 dark:text-zinc-650 text-zinc-400" />
                </span>
                <span className="text-emerald-500 dark:text-emerald-400 font-bold">{topK}</span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                step="1"
                value={topK}
                onChange={(e) => setTopK(parseInt(e.target.value))}
                className="w-full h-1.5 dark:bg-zinc-900 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <div className="flex justify-between text-[9px] dark:text-zinc-600 text-zinc-400 font-mono">
                <span>1 (HIGH FOCUS)</span>
                <span>20 (MAX RECALL)</span>
              </div>
            </div>

            {/* Hybrid Search Vector Visualizer */}
            <div className="dark:bg-zinc-950 bg-white border dark:border-zinc-850 border-zinc-200/80 p-3 rounded space-y-2.5 shadow-sm">
              <div className="flex justify-between font-mono text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1 cursor-help" title="Balance semantic vs keyword weight inside search ranker">
                  hybrid_search_alpha
                  <HelpCircle className="w-3.5 h-3.5 dark:text-zinc-650 text-zinc-400" />
                </span>
                <span className="text-emerald-500 dark:text-emerald-400 font-bold">{alpha.toFixed(2)}</span>
              </div>

              {/* Visual Balance Gauge */}
              <div className="flex items-center space-x-1.5 my-1 select-none">
                <span className="text-[9px] font-mono text-indigo-500 dark:text-indigo-400 w-12 text-left font-bold">{semanticPercent}% SEM</span>
                <div className="flex-1 h-3.5 dark:bg-zinc-900 bg-zinc-200 border dark:border-zinc-800 border-zinc-300 rounded relative overflow-hidden flex shadow-inner">
                  <div style={{ width: `${semanticPercent}%` }} className="bg-indigo-500/25 h-full border-r dark:border-indigo-500/50 border-indigo-400/50" />
                  <div style={{ width: `${keywordPercent}%` }} className="bg-emerald-500/25 h-full" />
                  <div style={{ left: `calc(${semanticPercent}% - 1px)` }} className="absolute top-0 bottom-0 w-0.5 bg-zinc-400 dark:bg-zinc-100" />
                </div>
                <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 w-12 text-right font-bold">{keywordPercent}% KEY</span>
              </div>

              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={alpha}
                onChange={(e) => setAlpha(parseFloat(e.target.value))}
                className="w-full h-1.5 dark:bg-zinc-900 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-500 dark:accent-zinc-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer Details */}
      <div className="p-4 border-t dark:border-zinc-800 border-zinc-200 dark:bg-zinc-900/50 bg-zinc-200/20 font-mono text-[10px] text-zinc-500 space-y-1.5">
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1">
            <HardDrive className="w-3.5 h-3.5" />
            NODE_PATH:
          </span>
          <span className="dark:text-zinc-400 text-zinc-650 font-semibold">/db/chroma_local</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" />
            RERANK_MODEL:
          </span>
          <span className="dark:text-zinc-400 text-zinc-650 font-semibold">gemini-flash-latest</span>
        </div>
      </div>
    </div>
  );
};
