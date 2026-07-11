import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Search, Terminal, GitBranch, ArrowRight, CornerDownLeft, Sparkles, Network, Layers, ShieldAlert, Cpu } from 'lucide-react';
import type { QuerySource, QueryResponse } from '../utils/api';

interface ConsolePaneProps {
  onQuerySubmit: (query: string, searchMode: string, nResults: number) => Promise<QueryResponse>;
  isStreaming: boolean;
  setIsStreaming: (streaming: boolean) => void;
  selectedSource: QuerySource | null;
  setSelectedSource: (source: QuerySource | null) => void;
}

export const ConsolePane: React.FC<ConsolePaneProps> = ({
  onQuerySubmit,
  isStreaming,
  setIsStreaming,
  selectedSource,
  setSelectedSource
}) => {
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'hybrid' | 'vector' | 'keyword'>('hybrid');
  const [nResults, setNResults] = useState(5);
  const [logs, setLogs] = useState<Array<{
    id: string;
    type: 'input' | 'output' | 'system' | 'error';
    text: string;
    searchMode?: string;
    latency?: number;
    tokensIndexed?: number;
    sources?: QuerySource[];
  }>>([
    {
      id: 'init',
      type: 'system',
      text: 'InsightEngine RAG Console initialized. System status: READY. Enter query to scan indexed vector spaces.'
    }
  ]);

  const [activeStreamText, setActiveStreamText] = useState('');
  const [activeStreamMeta, setActiveStreamMeta] = useState<{
    latency: number;
    searchMode: string;
    tokensIndexed: number;
  } | null>(null);
  const [activeStreamSources, setActiveStreamSources] = useState<QuerySource[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const terminalContainerRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut listener ('/' to focus search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Invisible scroll anchor to lock user to latest token
  useEffect(() => {
    if (isStreaming && terminalContainerRef.current) {
      terminalContainerRef.current.scrollTop = terminalContainerRef.current.scrollHeight;
    }
  }, [activeStreamText, isStreaming]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isStreaming) return;

    const currentQuery = query;
    setQuery('');
    setSelectedSource(null);

    // Push input log
    const inputLogId = Math.random().toString();
    setLogs(prev => [...prev, {
      id: inputLogId,
      type: 'input',
      text: currentQuery
    }]);

    setIsStreaming(true);
    setActiveStreamText('');
    setActiveStreamMeta(null);
    setActiveStreamSources([]);

    try {
      // Execute the request to the FastAPI server
      const result = await onQuerySubmit(currentQuery, searchMode, nResults);
      
      // Simulate token-by-token streaming for smooth developer visual experience (SSE Simulator)
      const tokens = result.answer.split(/(\s+)/);
      let tokenIndex = 0;
      let streamed = '';

      setActiveStreamMeta({
        latency: result.latency_ms || 120,
        searchMode: result.search_mode || searchMode,
        tokensIndexed: result.total_tokens_indexed || 0
      });
      setActiveStreamSources(result.sources || []);

      const interval = setInterval(() => {
        if (tokenIndex < tokens.length) {
          streamed += tokens[tokenIndex];
          setActiveStreamText(streamed);
          tokenIndex++;
        } else {
          clearInterval(interval);
          setIsStreaming(false);
          // Commit the finished output to logs
          setLogs(prev => [...prev, {
            id: Math.random().toString(),
            type: 'output',
            text: result.answer,
            searchMode: result.search_mode || searchMode,
            latency: result.latency_ms || 120,
            tokensIndexed: result.total_tokens_indexed || 0,
            sources: result.sources
          }]);
          setActiveStreamText('');
          setActiveStreamMeta(null);
          setActiveStreamSources([]);
        }
      }, 15); // 15ms per token simulates rapid stream retrieval

    } catch (err: any) {
      console.error(err);
      setIsStreaming(false);
      setLogs(prev => [...prev, {
        id: Math.random().toString(),
        type: 'error',
        text: `CORE_RAG_EXCEPTION: ${err.message || 'Connection refused by backend daemon.'}`
      }]);
    }
  };

  return (
    <div className="w-[30%] min-w-[340px] max-w-[450px] dark:bg-zinc-950 bg-white dark:border-zinc-800 border-zinc-200 border-l flex flex-col h-full select-none transition-colors duration-150">
      {/* ──────────────────────────────────────────────────────── */}
      {/* Console Header */}
      {/* ──────────────────────────────────────────────────────── */}
      <div className="h-10 border-b dark:border-zinc-800 border-zinc-200 px-3 dark:bg-zinc-900 bg-zinc-100 flex items-center justify-between font-mono text-xs">
        <div className="flex items-center space-x-2 dark:text-zinc-300 text-zinc-750 font-semibold">
          <Terminal className="w-3.5 h-3.5 dark:text-zinc-500 text-zinc-400" />
          <span>QUERY_RAG_CONSOLE</span>
        </div>
        <div className="flex items-center space-x-1 text-zinc-500">
          <span className="text-[10px] dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 px-1 rounded py-0.5 shadow-sm select-none">ESC_CLOSE</span>
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────── */}
      {/* Console Output Area (Terminal Style) */}
      {/* ──────────────────────────────────────────────────────── */}
      <div
        ref={terminalContainerRef}
        className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-4 dark:bg-zinc-950/40 bg-zinc-50/30 custom-scroll select-text"
      >
        {logs.map((log) => {
          if (log.type === 'system') {
            return (
              <div key={log.id} className="dark:text-zinc-500 text-zinc-400 flex items-start space-x-1.5 leading-relaxed select-none">
                <span className="dark:text-zinc-700 text-zinc-350 select-none">sys::</span>
                <span>{log.text}</span>
              </div>
            );
          }

          if (log.type === 'error') {
            return (
              <div key={log.id} className="dark:text-red-400 text-red-750 dark:bg-red-950/15 bg-red-50/70 border dark:border-red-900/40 border-red-200 p-2.5 rounded flex items-start space-x-2 leading-relaxed">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                <div>
                  <span className="font-bold block text-red-500 text-[10px] tracking-wider">ERROR_DAEMON_ALERT</span>
                  <span>{log.text}</span>
                </div>
              </div>
            );
          }

          if (log.type === 'input') {
            return (
              <div key={log.id} className="dark:text-zinc-200 text-zinc-800 border-l-2 dark:border-zinc-800 border-zinc-300 pl-2 py-0.5 flex items-start space-x-1.5 font-bold">
                <span className="dark:text-zinc-650 text-zinc-400 select-none">$ ie-rag --query</span>
                <span className="font-sans font-semibold text-sm tracking-tight dark:text-zinc-100 text-zinc-900">"{log.text}"</span>
              </div>
            );
          }

          return (
            <div key={log.id} className="space-y-3.5 border-b dark:border-zinc-900 border-zinc-200/60 pb-4">
              <div className="dark:text-zinc-300 text-zinc-800 font-sans text-sm leading-relaxed font-normal dark:bg-zinc-900/30 bg-zinc-100/60 p-3.5 rounded border dark:border-zinc-900 border-zinc-200 shadow-sm">
                <div className="flex items-center space-x-1 text-[10px] dark:text-zinc-500 text-zinc-450 font-mono mb-2 border-b dark:border-zinc-850/50 border-zinc-200 pb-1.5 select-none">
                  <Cpu className="w-3 h-3 text-emerald-500" />
                  <span>RAG_DAEMON_RESPONSE // METRIC_OK</span>
                </div>
                <div className="prose prose-sm dark:prose-invert prose-zinc max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{log.text}</ReactMarkdown>
                </div>
              </div>

              {/* RAG response performance specs */}
              <div className="flex items-center gap-3 text-[9px] dark:text-zinc-500 text-zinc-450 font-mono select-none px-1">
                <span className="flex items-center gap-0.5"><Sparkles className="w-3 h-3 text-emerald-500" /> LATENCY: <strong className="dark:text-zinc-350 text-zinc-700">{log.latency}ms</strong></span>
                <span className="flex items-center gap-0.5"><GitBranch className="w-3 h-3 text-indigo-400" /> MODE: <strong className="dark:text-zinc-350 text-zinc-700 uppercase">{log.searchMode}</strong></span>
                <span className="flex items-center gap-0.5"><Layers className="w-3 h-3 text-zinc-500" /> TOKENS: <strong className="dark:text-zinc-350 text-zinc-700">{(log.tokensIndexed || 0).toLocaleString()}</strong></span>
              </div>

              {/* Citation Tree for this log */}
              {log.sources && log.sources.length > 0 && (
                <div className="pl-2 border-l dark:border-zinc-800 border-zinc-250 space-y-1.5 select-none">
                  <div className="text-[10px] dark:text-zinc-500 text-zinc-450 font-mono uppercase tracking-wider flex items-center space-x-1 font-bold">
                    <Network className="w-3 h-3" />
                    <span>Citations & Sources ({log.sources.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {log.sources.map((src) => (
                      <div
                        key={src.chunk_index}
                        onClick={() => setSelectedSource(src)}
                        className={`p-2.5 rounded border transition-all cursor-pointer text-left font-mono shadow-sm ${
                          selectedSource?.chunk_index === src.chunk_index && selectedSource?.filename === src.filename
                            ? 'dark:bg-indigo-950/20 bg-indigo-50/50 dark:border-indigo-800 border-indigo-300 dark:text-zinc-100 text-zinc-900'
                            : 'dark:bg-zinc-950 bg-white dark:border-zinc-900 border-zinc-200 dark:text-zinc-450 text-zinc-600 hover:border-zinc-300 dark:hover:border-zinc-800 hover:text-zinc-800'
                        }`}
                      >
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="dark:text-zinc-300 text-zinc-800 truncate max-w-[140px] font-bold">{src.filename}</span>
                          <span className={`px-1 text-[8px] font-bold rounded ${src.relevance && src.relevance >= 80 ? 'text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-950/50' : 'text-zinc-500 bg-zinc-100 dark:bg-zinc-900'}`}>
                            SCORE: {src.relevance}%
                          </span>
                        </div>
                        <div className="text-[9px] dark:text-zinc-500 text-zinc-400 mt-1 flex justify-between">
                          <span>CHUNK #{src.chunk_index}</span>
                          <span>PAGE {src.page_number || '?'} OF {src.total_pages || '?'}</span>
                        </div>
                        <div className="text-xs font-sans dark:text-zinc-400 text-zinc-700 mt-1.5 border-t dark:border-zinc-900 border-zinc-150 pt-1 leading-relaxed">
                          {src.text}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Live SSE Token Stream rendering */}
        {isStreaming && (
          <div className="space-y-3.5 border-b dark:border-zinc-900 border-zinc-200 pb-4">
            <div className="dark:text-zinc-300 text-zinc-800 font-sans text-sm leading-relaxed font-normal dark:bg-zinc-900/30 bg-zinc-100 p-3.5 rounded border dark:border-zinc-900 border-zinc-200 terminal-cursor">
              <div className="flex items-center space-x-1 text-[10px] dark:text-zinc-500 text-zinc-400 font-mono mb-2 border-b dark:border-zinc-850/50 border-zinc-200 pb-1.5 select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span>RAG_SSE_STREAMING_ACTIVE...</span>
              </div>
              <div className="prose prose-sm dark:prose-invert prose-zinc max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeStreamText}</ReactMarkdown>
              </div>
            </div>

            {activeStreamMeta && (
              <div className="flex items-center gap-3 text-[9px] dark:text-zinc-500 text-zinc-400 font-mono select-none px-1">
                <span>LATENCY: <strong className="dark:text-zinc-300 text-zinc-700">{activeStreamMeta.latency}ms</strong></span>
                <span>MODE: <strong className="dark:text-zinc-300 text-zinc-700 uppercase">{activeStreamMeta.searchMode}</strong></span>
                <span>TOKENS: <strong className="dark:text-zinc-300 text-zinc-700">{activeStreamMeta.tokensIndexed.toLocaleString()}</strong></span>
              </div>
            )}

            {/* Citations preview loading during streaming */}
            {activeStreamSources.length > 0 && (
              <div className="pl-2 border-l dark:border-zinc-800 border-zinc-200 space-y-1.5 select-none">
                <div className="text-[10px] dark:text-zinc-500 text-zinc-400 font-mono uppercase tracking-wider flex items-center space-x-1 font-bold">
                  <Network className="w-3 h-3 text-zinc-500" />
                  <span>Citations Detected ({activeStreamSources.length})</span>
                </div>
                <div className="space-y-1 opacity-60">
                  {activeStreamSources.map((src) => (
                    <div
                      key={src.chunk_index}
                      className="p-1.5 rounded border dark:bg-zinc-950 bg-white dark:border-zinc-900 border-zinc-200 text-left font-mono text-[10px]"
                    >
                      <div className="flex justify-between items-center text-[9px] dark:text-zinc-500 text-zinc-400">
                        <span className="truncate max-w-[140px]">{src.filename}</span>
                        <span>SCORE: {src.relevance}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={terminalEndRef} />
      </div>

      {/* ──────────────────────────────────────────────────────── */}
      {/* Console Input Area (Command-Bar style) */}
      {/* ──────────────────────────────────────────────────────── */}
      <div className="border-t dark:border-zinc-800 border-zinc-200 dark:bg-zinc-900/60 bg-zinc-100/80 p-3 space-y-3 select-none">
        {/* Tuning Controls */}
        <div className="flex items-center justify-between text-[10px] font-mono dark:text-zinc-550 text-zinc-500 font-semibold">
          <div className="flex items-center space-x-1.5">
            <span className="dark:text-zinc-400 text-zinc-600">MODE:</span>
            <div className="flex p-0.5 dark:bg-zinc-950 bg-zinc-200 border dark:border-zinc-850 border-zinc-300 rounded">
              {['hybrid', 'vector', 'keyword'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSearchMode(mode as any)}
                  className={`px-1.5 py-0.5 rounded text-[10px] uppercase tracking-tighter transition-all font-bold cursor-pointer ${
                    searchMode === mode
                      ? 'dark:bg-zinc-900 bg-white border dark:border-zinc-800 border-zinc-250 dark:text-emerald-400 text-emerald-600 font-extrabold shadow-sm'
                      : 'dark:text-zinc-500 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <span className="dark:text-zinc-400 text-zinc-650">TARGET:</span>
            <select
              value={nResults}
              onChange={(e) => setNResults(parseInt(e.target.value))}
              className="dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-350 rounded px-1.5 py-0.5 text-[10px] dark:text-zinc-300 text-zinc-700 outline-none cursor-pointer font-bold shadow-sm"
            >
              {[3, 5, 8, 10, 15].map(n => (
                <option key={n} value={n}>{n} CHUNKS</option>
              ))}
            </select>
          </div>
        </div>

        {/* Input Bar Form */}
        <form onSubmit={handleSubmit} className="relative">
          <div className="flex items-center dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-700 focus-within:border-emerald-500/85 focus-within:ring-1 focus-within:ring-emerald-500/20 rounded pl-2.5 pr-1.5 py-1.5 transition-all shadow-sm">
            <Search className="w-4 h-4 text-zinc-400 shrink-0 mr-2" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isStreaming}
              placeholder="Search indexed knowledge base... (Press /)"
              className="w-full bg-transparent text-sm dark:text-zinc-100 text-zinc-900 focus:outline-none placeholder-zinc-400 dark:placeholder-zinc-600 disabled:opacity-50 select-text font-sans font-medium"
            />

            <button
              type="submit"
              disabled={!query.trim() || isStreaming}
              className="dark:bg-zinc-900 bg-zinc-100 hover:dark:bg-zinc-800 hover:bg-zinc-200 border dark:border-zinc-800 border-zinc-300 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 p-1.5 rounded disabled:opacity-30 disabled:hover:bg-transparent transition-all flex items-center justify-center shrink-0 ml-2 cursor-pointer shadow-sm"
              title="Execute Query (Enter)"
            >
              {isStreaming ? (
                <span className="w-3.5 h-3.5 border border-zinc-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <div className="flex items-center text-[9px] font-mono gap-0.5 font-bold">
                  <ArrowRight className="w-3 h-3" />
                  <CornerDownLeft className="w-2.5 h-2.5 text-zinc-400 dark:text-zinc-500" />
                </div>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
