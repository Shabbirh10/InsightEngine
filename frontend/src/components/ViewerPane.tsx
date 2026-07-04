import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, FileText, LayoutGrid, Cpu, Code2, AlertCircle } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import type { QuerySource } from '../utils/api';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.js`;

interface ViewerPaneProps {
  activeFile: File | null;
  activePage: number;
  setActivePage: (page: number | ((prev: number) => number)) => void;
  totalPages: number;
  setTotalPages: (total: number) => void;
  selectedSource: QuerySource | null;
}

// Technical details to display when viewing a page of the mock document ("Attention Is All You Need")
interface ExtractedElement {
  id: string;
  type: 'chart' | 'table' | 'diagram' | 'formula';
  label: string;
  confidence: number;
  bbox: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
  description: string;
  data: any;
}

const MOCK_PAGES: Record<number, { text: string; elements: ExtractedElement[] }> = {
  1: {
    text: "Attention Is All You Need\n\nAbstract: The dominant sequence transduction models are based on complex recurrent or convolutional neural networks in an encoder-decoder configuration. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.\n\n1 Introduction\n\nRecurrent neural networks, long short-term memory and gated recurrent neural networks in particular, have been firmly established as state of the art approaches in sequence modeling and transduction problems.\n\nHowever, sequential computation precludes parallelization within training examples, which becomes critical at longer sequence lengths. Attention mechanisms have become an integral part of compelling sequence modeling and transduction models, allowing modeling of dependencies without regard to their distance in the input or output sequences.",
    elements: [
      {
        id: "VIS_1_1",
        type: "diagram",
        label: "Transformer Architecture",
        confidence: 0.994,
        bbox: [520, 32, 600, 548],
        description: "Schematic diagram showing Encoder (left) and Decoder (right) structures with multi-head attention blocks.",
        data: {
          layers: { encoder: 6, decoder: 6 },
          mechanisms: ["Scaled Dot-Product Attention", "Multi-Head Attention"],
          feed_forward: "FFN(x) = max(0, xW1 + b1)W2 + b2"
        }
      }
    ]
  },
  2: {
    text: "2 Background\n\nThe goal of reducing sequential computation also forms the foundation of Extended Neural GPU, ByteNet and ConvS2S, all of which use convolutional neural networks as basic building blocks. In these models, the number of operations required to relate signals from two arbitrary positions grows in the distance between positions.\n\nThis makes it more difficult to learn dependencies between distant positions. In the Transformer this is reduced to a constant number of operations, albeit at the cost of reduced effective resolution due to averaging attention-weighted positions.\n\n2.1 Self-Attention\n\nSelf-attention, sometimes called intra-attention, is an attention mechanism relating different positions of a single sequence in order to compute a representation of the sequence. It has been used successfully in a variety of tasks including reading comprehension, abstractive summarization, textual entailment and learning task-independent sentence representations.",
    elements: [
      {
        id: "VIS_2_1",
        type: "formula",
        label: "Attention Formula",
        confidence: 0.988,
        bbox: [520, 32, 600, 548],
        description: "Mathematical representation of Scaled Dot-Product Attention calculation matrix operations.",
        data: {
          latex: "Attention(Q, K, V) = softmax(QK^T / sqrt(d_k))V",
          dimensions: { Q: "n x d_k", K: "m x d_k", V: "m x d_v" }
        }
      }
    ]
  },
  3: {
    text: "3 Model Architecture\n\nMost competitive neural sequence transduction models have an encoder-decoder structure. Here, the encoder maps an input sequence of symbol representations (x1, ..., xn) to a sequence of continuous representations z = (z1, ..., zn). Given z, the decoder then generates an output sequence (y1, ..., ym) of symbols one at a time.\n\nAt each step the model is auto-regressive, consuming the previously generated symbols as additional input when generating the next.\n\n3.1 Attention\n\nAn attention function can be described as mapping a query and a set of key-value pairs to an output, where the query, keys, values, and output are all vectors. The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function of the query with the corresponding key.",
    elements: [
      {
        id: "VIS_3_1",
        type: "chart",
        label: "Scaled Dot-Product vs Multi-Head Attention",
        confidence: 0.965,
        bbox: [520, 32, 600, 548],
        description: "Comparative visual representation of attention score computation pathways and multi-head split projections.",
        data: {
          heads: 8,
          dimension_keys: 64,
          dimension_values: 64
        }
      }
    ]
  },
  4: {
    text: "4 Why Self-Attention\n\nWe compare various aspects of self-attention layers to recurrent and convolutional layers commonly used for mapping one variable-length sequence of continuous representations to another sequence of equal length. To motivate our use of self-attention we consider three desiderata.\n\nOne is the total computational complexity per layer. Another is the amount of computation that can be parallelized, as measured by the minimum number of sequential operations required. The third is the path length between long-range dependencies in the network. Learning long-range dependencies is a key challenge in many sequence transduction tasks. As shown in Table 1, a self-attention layer connects all positions with a constant number of sequentially executed operations.",
    elements: [
      {
        id: "VIS_4_1",
        type: "table",
        label: "Complexity Comparison Table",
        confidence: 0.991,
        bbox: [520, 32, 600, 548],
        description: "Matrix detailing maximum path lengths, complexity per layer, and minimum sequential operations across Recurrent, Convolutional, and Self-Attention architectures.",
        data: {
          headers: ["Layer Type", "Complexity per Layer", "Sequential Operations", "Maximum Path Length"],
          rows: [
            ["Self-Attention", "O(n^2 * d)", "O(1)", "O(1)"],
            ["Recurrent", "O(n * d^2)", "O(n)", "O(n)"],
            ["Convolutional", "O(k * n * d^2)", "O(1)", "O(log_k(n))"]
          ]
        }
      }
    ]
  }
};

export const ViewerPane: React.FC<ViewerPaneProps> = ({
  activeFile,
  activePage,
  setActivePage,
  totalPages,
  setTotalPages,
  selectedSource
}) => {
  const [zoom, setZoom] = useState(100);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [selectedElement, setSelectedElement] = useState<ExtractedElement | null>(null);
  const [showJsonInspector, setShowJsonInspector] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load PDF when file changes
  useEffect(() => {
    if (!activeFile) {
      setPdfDoc(null);
      setTotalPages(4); // Reset to mock PDF page total
      setActivePage(1);
      setRenderError(null);
      return;
    }

    const loadPdf = async () => {
      try {
        setRenderError(null);
        setPdfRendering(true);
        const fileReader = new FileReader();
        fileReader.onload = async (e) => {
          try {
            const typedarray = new Uint8Array(e.target?.result as ArrayBuffer);
            const loadingTask = pdfjsLib.getDocument({ data: typedarray });
            const pdf = await loadingTask.promise;
            setPdfDoc(pdf);
            setTotalPages(pdf.numPages);
            setActivePage(1);
          } catch (err: any) {
            console.error("PDF parsing error:", err);
            setRenderError(`PDF parse failure: ${err.message || err}`);
          } finally {
            setPdfRendering(false);
          }
        };
        fileReader.readAsArrayBuffer(activeFile);
      } catch (err: any) {
        setRenderError(`FileReader error: ${err.message || err}`);
        setPdfRendering(false);
      }
    };

    loadPdf();
  }, [activeFile]);

  // Handle source-directed page jumping
  useEffect(() => {
    if (selectedSource && selectedSource.page_number) {
      setActivePage(selectedSource.page_number);
    }
  }, [selectedSource]);

  // Render active page to canvas
  useEffect(() => {
    if (!pdfDoc) {
      // Clear canvas if showing mock document
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      // Auto-select first element of mock page
      const mockElements = MOCK_PAGES[activePage]?.elements || [];
      setSelectedElement(mockElements[0] || null);
      return;
    }

    const renderPage = async () => {
      try {
        setPdfRendering(true);
        const page = await pdfDoc.getPage(activePage);
        const canvas = canvasRef.current;
        if (!canvas) return;

        const context = canvas.getContext('2d');
        if (!context) return;

        // Calculate scale
        const viewport = page.getViewport({ scale: zoom / 100 * 1.5 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        };

        await page.render(renderContext).promise;
      } catch (err: any) {
        console.error("PDF page render error:", err);
        setRenderError(`Render failed: ${err.message}`);
      } finally {
        setPdfRendering(false);
      }
    };

    renderPage();
  }, [pdfDoc, activePage, zoom]);

  const handlePrevPage = () => {
    setActivePage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setActivePage((prev) => Math.min(totalPages, prev + 1));
  };

  const activeMock = MOCK_PAGES[activePage] || { text: 'TECHNICAL_DOCUMENT_STREAMING...', elements: [] };

  return (
    <div className="flex-1 flex flex-col h-full dark:bg-zinc-950 bg-zinc-50 transition-colors duration-150">
      {/* ──────────────────────────────────────────────────────── */}
      {/* Top Half: Document Rendering Pane */}
      {/* ──────────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-[50%] flex flex-col border-b dark:border-zinc-800 border-zinc-200">
        {/* Document Header Controls */}
        <div className="h-10 dark:bg-zinc-900 bg-zinc-200 border-b dark:border-zinc-800 border-zinc-300 px-3 flex items-center justify-between font-mono text-xs select-none">
          <div className="flex items-center space-x-2 dark:text-zinc-300 text-zinc-800 font-bold">
            <FileText className="w-3.5 h-3.5 dark:text-zinc-500 text-zinc-400" />
            <span className="truncate max-w-[200px]" title={activeFile ? activeFile.name : 'attention_is_all_you_need.pdf'}>
              {activeFile ? activeFile.name : 'attention_is_all_you_need.pdf'}
            </span>
            <span className="text-[10px] dark:text-zinc-400 text-zinc-600 dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-300 px-1.5 rounded font-extrabold shadow-sm">
              {activeFile ? 'USER_DOC' : 'SYSTEM_MOCK'}
            </span>
          </div>

          {/* Page Navigator */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrevPage}
              disabled={activePage === 1}
              className="p-1 rounded dark:text-zinc-455 text-zinc-650 hover:dark:text-zinc-200 hover:text-zinc-905 hover:bg-zinc-300 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="dark:text-zinc-300 text-zinc-700 text-xs font-semibold">
              PAGE <span className="dark:text-zinc-100 text-zinc-900 font-extrabold">{activePage}</span> OF <span className="dark:text-zinc-100 text-zinc-900">{totalPages}</span>
            </span>
            <button
              onClick={handleNextPage}
              disabled={activePage === totalPages}
              className="p-1 rounded dark:text-zinc-455 text-zinc-650 hover:dark:text-zinc-200 hover:text-zinc-905 hover:bg-zinc-300 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom & View Controls */}
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setZoom(prev => Math.max(50, prev - 10))}
              className="p-1 rounded dark:text-zinc-455 text-zinc-650 hover:dark:text-zinc-200 hover:text-zinc-905 hover:bg-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] dark:text-zinc-500 text-zinc-450 w-8 text-center font-bold">{zoom}%</span>
            <button
              onClick={() => setZoom(prev => Math.min(200, prev + 10))}
              className="p-1 rounded dark:text-zinc-455 text-zinc-650 hover:dark:text-zinc-200 hover:text-zinc-905 hover:bg-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-3 dark:bg-zinc-800 bg-zinc-300 mx-1" />
            <button className="p-1 rounded dark:text-zinc-455 text-zinc-650 hover:dark:text-zinc-200 hover:text-zinc-905 hover:bg-zinc-300 dark:hover:bg-zinc-800 cursor-pointer" title="Expand View">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* View Canvas Body */}
        <div
          ref={containerRef}
          className="flex-1 overflow-auto p-4 flex items-start justify-center relative dark:bg-zinc-950/80 bg-zinc-100/30 custom-scroll"
        >
          {pdfRendering && (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/50 z-10 font-mono text-xs text-zinc-400 space-x-2">
              <span className="w-3 h-3 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span>RENDERING_PAGE_CANVAS...</span>
            </div>
          )}

          {renderError && (
            <div className="absolute inset-x-4 top-4 p-3 bg-red-950/30 border border-red-900 rounded flex items-start space-x-2 text-red-400 font-mono text-xs z-10">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">RENDER_ERROR:</span>
                {renderError}
              </div>
            </div>
          )}

          {/* Actual PDF rendering or high fidelity mock */}
          {activeFile ? (
            <canvas ref={canvasRef} className="border dark:border-zinc-800 border-zinc-300 bg-white shadow-md" />
          ) : (
            <div
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
              className="w-[580px] min-h-[720px] dark:bg-zinc-900 bg-white border dark:border-zinc-800 border-zinc-300 rounded p-8 shadow-2xl flex flex-col justify-between relative text-left font-sans select-text transition-all duration-100 shrink-0 text-zinc-800 dark:text-zinc-300"
            >
              {/* Decorative Document Sheet Header */}
              <div className="border-b dark:border-zinc-800 border-zinc-200 pb-3 mb-4 flex justify-between items-center text-[10px] font-mono text-zinc-500 dark:text-zinc-500">
                <span>PROJECT: INSIGHT_ENGINE // TECHNICAL_SPEC_DOC</span>
                <span>NIPS-2017</span>
              </div>

              {/* Document Title / Meta block only on page 1 */}
              {activePage === 1 && (
                <div className="mb-4 space-y-1 dark:bg-zinc-950 bg-zinc-50/50 p-3 rounded border dark:border-zinc-850 border-zinc-250 shadow-sm">
                  <h1 className="dark:text-zinc-100 text-zinc-900 font-bold text-base leading-tight tracking-tight">Attention Is All You Need</h1>
                  <div className="text-[9px] dark:text-zinc-400 text-zinc-650 font-mono italic leading-normal border-l dark:border-zinc-800 border-zinc-300 pl-2">
                    Ashish Vaswani*, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Lukasz Kaiser, Illia Polosukhin
                  </div>
                  <div className="text-[8px] dark:text-zinc-500 text-zinc-450 font-mono">Google Brain / Google Research / University of Toronto</div>
                </div>
              )}

              {/* Document Text */}
              <div className="space-y-3.5 text-xs leading-relaxed dark:text-zinc-300 text-zinc-800 font-sans flex-1">
                {activeMock.text.split('\n\n').map((para, i) => {
                  const isTitle = para.startsWith("Attention Is All You Need");
                  if (isTitle) return null; // Rendered in metadata header

                  const isHeader = para.startsWith("Abstract") || para.startsWith("1 ") || para.startsWith("2 ") || para.startsWith("3 ") || para.startsWith("4 ");
                  if (isHeader) {
                    return (
                      <h3 key={i} className="dark:text-zinc-100 text-zinc-900 font-bold text-xs tracking-tight border-b dark:border-zinc-850 border-zinc-200 pb-1 mt-3 select-text font-sans">
                        {para}
                      </h3>
                    );
                  }

                  const isSubHeader = para.startsWith("2.1 ") || para.startsWith("3.1 ");
                  if (isSubHeader) {
                    return (
                      <h4 key={i} className="dark:text-zinc-200 text-zinc-900 font-bold text-[11px] mt-2 select-text font-sans">
                        {para}
                      </h4>
                    );
                  }

                  return (
                    <p key={i} className="text-[11px] leading-relaxed dark:text-zinc-300 text-zinc-750 select-text font-sans">
                      {para}
                    </p>
                  );
                })}
              </div>

              {/* Visual Asset Boxes mapped inside page flow */}
              {activePage === 1 && (
                <div className="border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-950/50 bg-zinc-50/50 rounded p-2.5 mt-4 flex items-center justify-between text-[10px] font-mono h-20 select-none shadow-sm">
                  <div className="space-y-0.5 max-w-[65%]">
                    <span className="text-emerald-500 dark:text-emerald-400 font-bold text-[9px]">FIGURE 1: TRANSFORMER DESIGN</span>
                    <p className="dark:text-zinc-500 text-zinc-500 font-sans text-[8px] leading-tight">Encoder and Decoder stack connections configured with positional feed-forward layers.</p>
                  </div>
                  <div className="w-16 h-12 dark:bg-zinc-900 bg-zinc-200 border dark:border-zinc-800 border-zinc-300 rounded flex items-center justify-center dark:text-zinc-650 text-zinc-500 text-[8px] font-bold shadow-inner">
                    [MODEL_FIG]
                  </div>
                </div>
              )}

              {activePage === 2 && (
                <div className="border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-950/50 bg-zinc-50/50 rounded p-2.5 mt-4 flex items-center justify-between text-[10px] font-mono h-20 select-none shadow-sm">
                  <div className="space-y-0.5 max-w-[65%]">
                    <span className="text-emerald-500 dark:text-emerald-400 font-bold text-[9px]">FORMULA 1: ATTENTION KERNEL</span>
                    <p className="dark:text-zinc-500 text-zinc-500 font-sans text-[8px] leading-tight">Softmax matrix scaling based on query, key dimension coefficients.</p>
                  </div>
                  <div className="w-16 h-12 dark:bg-zinc-900 bg-zinc-200 border dark:border-zinc-800 border-zinc-300 rounded flex items-center justify-center dark:text-zinc-650 text-zinc-500 text-[8px] font-bold shadow-inner">
                    [FORMULA]
                  </div>
                </div>
              )}

              {activePage === 3 && (
                <div className="border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-950/50 bg-zinc-50/50 rounded p-2.5 mt-4 flex items-center justify-between text-[10px] font-mono h-20 select-none shadow-sm">
                  <div className="space-y-0.5 max-w-[65%]">
                    <span className="text-emerald-500 dark:text-emerald-400 font-bold text-[9px]">FIGURE 2: PROJECTIONS GAP</span>
                    <p className="dark:text-zinc-500 text-zinc-500 font-sans text-[8px] leading-tight">Parallel scaled dot-product heads computing in continuous workspace representation.</p>
                  </div>
                  <div className="w-16 h-12 dark:bg-zinc-900 bg-zinc-200 border dark:border-zinc-800 border-zinc-300 rounded flex items-center justify-center dark:text-zinc-650 text-zinc-500 text-[8px] font-bold shadow-inner">
                    [CHART]
                  </div>
                </div>
              )}

              {activePage === 4 && (
                <div className="border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-950/50 bg-zinc-50/50 rounded p-2.5 mt-4 flex items-center justify-between text-[10px] font-mono h-20 select-none shadow-sm">
                  <div className="space-y-0.5 max-w-[65%]">
                    <span className="text-emerald-500 dark:text-emerald-400 font-bold text-[9px]">TABLE 1: COMPLEXITY MATRIX</span>
                    <p className="dark:text-zinc-500 text-zinc-500 font-sans text-[8px] leading-tight">Compares maximum sequential paths and FLOPS across model architecture layouts.</p>
                  </div>
                  <div className="w-16 h-12 dark:bg-zinc-900 bg-zinc-200 border dark:border-zinc-800 border-zinc-300 rounded flex items-center justify-center dark:text-zinc-650 text-zinc-500 text-[8px] font-bold shadow-inner">
                    [TABLE_DATA]
                  </div>
                </div>
              )}

              {/* Simulating Bounding Boxes Overlay on Mock Page */}
              {activeMock.elements.map((elem) => (
                <div
                  key={elem.id}
                  onClick={() => setSelectedElement(elem)}
                  style={{
                    top: `${elem.bbox[0]}px`,
                    left: `${elem.bbox[1]}px`,
                    height: `${elem.bbox[2] - elem.bbox[0]}px`,
                    width: `${elem.bbox[3] - elem.bbox[1]}px`,
                  }}
                  className={`absolute border border-dashed cursor-pointer rounded transition-all flex items-center justify-center ${
                    selectedElement?.id === elem.id
                      ? 'border-emerald-500 bg-emerald-500/10 bbox-pulse'
                      : 'border-zinc-350 dark:border-zinc-700 bg-zinc-950/5 dark:bg-zinc-950/20 hover:border-zinc-500 hover:bg-zinc-500/5'
                  }`}
                  title={`${elem.label} (${(elem.confidence * 100).toFixed(1)}%)`}
                >
                  <span className="dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-300 text-[8px] font-mono px-1 rounded py-0.5 text-zinc-550 dark:text-zinc-400 absolute top-[-10px] left-1 select-none shadow-sm font-semibold">
                    {elem.label}
                  </span>
                </div>
              ))}

              {/* Source Chunk Highlight overlay */}
              {selectedSource && selectedSource.page_number === activePage && (
                <div className="absolute inset-x-6 top-[220px] bottom-[220px] border border-indigo-500/50 bg-indigo-500/5 rounded p-2 pointer-events-none flex items-center justify-center">
                  <div className="text-[9px] font-mono dark:bg-zinc-950 bg-white border dark:border-indigo-500/80 border-indigo-300 px-1.5 rounded text-indigo-650 dark:text-indigo-400 absolute top-[-9px] right-2 select-none shadow-sm font-bold">
                    CITED_CHUNK #{selectedSource.chunk_index}
                  </div>
                </div>
              )}

              <div className="mt-6 border-t dark:border-zinc-800 border-zinc-200 pt-3 flex justify-between items-center text-[9px] font-mono text-zinc-550 dark:text-zinc-600 select-none">
                <span>CLASSIFIED // NOT_FOR_DISTRIBUTION</span>
                <span>PAGE_0{activePage}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────── */}
      {/* Bottom Half: Multimodal Visual Context Extraction Panel */}
      {/* ──────────────────────────────────────────────────────── */}
      <div className="h-[40%] min-h-[180px] flex flex-col dark:bg-zinc-950 bg-white">
        {/* Sub-header */}
        <div className="h-9 dark:bg-zinc-900 bg-zinc-200 border-b dark:border-zinc-850 border-zinc-300 px-3 flex items-center justify-between font-mono text-xs select-none">
          <div className="flex items-center space-x-2 dark:text-zinc-300 text-zinc-800 font-bold">
            <LayoutGrid className="w-3.5 h-3.5 dark:text-zinc-500 text-zinc-400" />
            <span>MULTIMODAL_EXTRACTOR_OUTPUT</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] dark:text-zinc-500 text-zinc-650 flex items-center gap-1 font-semibold">
              <Cpu className="w-3 h-3 text-emerald-500" />
              VISION_PIPELINE: ACTIVE
            </span>
          </div>
        </div>

        {/* Panel Main Grid */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col md:flex-row gap-3 custom-scroll">
          {/* Left Sub-Pane: Extracted Visual Element Canvas */}
          <div className="w-full md:w-1/3 border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-900 bg-zinc-100 rounded p-2.5 flex flex-col justify-between font-mono shadow-sm">
            <span className="text-[9px] dark:text-zinc-500 text-zinc-400 border-b dark:border-zinc-850 border-zinc-200 pb-1.5 flex justify-between font-semibold">
              <span>SCAN_CANVAS_RENDER</span>
              <span className="dark:text-zinc-400 text-zinc-600">{selectedElement ? selectedElement.id : 'NO_ELEMENT'}</span>
            </span>

            {selectedElement ? (
              <div className="flex-1 my-2 flex items-center justify-center dark:bg-zinc-950 bg-white border dark:border-zinc-800 border-zinc-200 rounded relative overflow-hidden min-h-[100px] shadow-inner">
                {/* Simulated Segment Drawings */}
                {selectedElement.type === 'diagram' && (
                  <svg className="w-32 h-20 dark:text-zinc-400 text-zinc-600" viewBox="0 0 160 100">
                    <rect x="10" y="20" width="40" height="60" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <rect x="110" y="20" width="40" height="60" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <circle cx="80" cy="50" r="15" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M 50 35 L 65 50 L 50 65 M 110 35 L 95 50 L 110 65" fill="none" stroke="currentColor" strokeWidth="1" />
                    <text x="30" y="55" fontSize="8" textAnchor="middle" fill="currentColor">ENC</text>
                    <text x="130" y="55" fontSize="8" textAnchor="middle" fill="currentColor">DEC</text>
                    <text x="80" y="53" fontSize="7" textAnchor="middle" fill="currentColor">ATTN</text>
                  </svg>
                )}
                {selectedElement.type === 'formula' && (
                  <div className="text-center px-2">
                    <code className="dark:text-zinc-200 text-zinc-850 text-[10px] block py-1 font-bold dark:bg-zinc-900 bg-zinc-100 rounded">{selectedElement.data.latex}</code>
                    <span className="text-[8px] text-zinc-400 dark:text-zinc-500">DIM_Q: {selectedElement.data.dimensions.Q} | DIM_K: {selectedElement.data.dimensions.K}</span>
                  </div>
                )}
                {selectedElement.type === 'chart' && (
                  <svg className="w-32 h-20 dark:text-zinc-400 text-zinc-650" viewBox="0 0 160 100">
                    <line x1="20" y1="80" x2="140" y2="80" stroke="currentColor" strokeWidth="1.5" />
                    <line x1="20" y1="10" x2="20" y2="80" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M 20 60 Q 50 40 80 50 T 140 15" fill="none" stroke="#10b981" strokeWidth="2" />
                    <path d="M 20 70 Q 50 65 80 40 T 140 30" fill="none" stroke="#6366f1" strokeWidth="1.5" strokeDasharray="3 3" />
                    <text x="140" y="92" fontSize="6" textAnchor="end" fill="currentColor">DIM</text>
                    <text x="15" y="15" fontSize="6" textAnchor="middle" fill="currentColor" transform="rotate(-90 15 15)">SCORES</text>
                  </svg>
                )}
                {selectedElement.type === 'table' && (
                  <div className="w-full h-full p-1.5 flex flex-col justify-center text-[7.5px] overflow-hidden font-bold">
                    <div className="grid grid-cols-4 border-b dark:border-zinc-800 border-zinc-200 pb-0.5 dark:text-zinc-400 text-zinc-600">
                      <span>TYPE</span>
                      <span>COMPL</span>
                      <span>SEQ</span>
                      <span>PATH</span>
                    </div>
                    <div className="grid grid-cols-4 py-0.5 dark:text-zinc-300 text-zinc-850">
                      <span>Self-Attn</span>
                      <span>O(n²·d)</span>
                      <span>O(1)</span>
                      <span>O(1)</span>
                    </div>
                    <div className="grid grid-cols-4 py-0.5 dark:text-zinc-455 text-zinc-550 border-t dark:border-zinc-900 border-zinc-100">
                      <span>Recur</span>
                      <span>O(n·d²)</span>
                      <span>O(n)</span>
                      <span>O(n)</span>
                    </div>
                  </div>
                )}
                {/* Visual grid overlay for scanner effect */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.015)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:10px_10px] pointer-events-none" />
                <div className="absolute bottom-1 right-1 text-[7px] dark:text-zinc-600 text-zinc-450 dark:bg-zinc-900 bg-zinc-100 px-1 border dark:border-zinc-800 border-zinc-250 rounded font-semibold">
                  MODEL: MM_SCN_V1
                </div>
              </div>
            ) : (
              <div className="flex-1 my-2 flex items-center justify-center dark:bg-zinc-950 bg-white border dark:border-zinc-850 border-zinc-200 rounded text-[10px] text-zinc-400 dark:text-zinc-600 font-semibold shadow-inner">
                NO_VISUAL_ELEMENTS_ON_PAGE
              </div>
            )}

            <div className="text-[9px] dark:text-zinc-400 text-zinc-600 flex justify-between font-semibold">
              <span>SCAN_QUALITY: HIGH</span>
              <span>RESOL: 300DPI</span>
            </div>
          </div>

          {/* Right Sub-Pane: Key Metadata Table */}
          <div className="flex-1 border dark:border-zinc-800 border-zinc-200 dark:bg-zinc-900 bg-zinc-100 rounded p-2.5 flex flex-col justify-between font-mono text-[11px] shadow-sm">
            <div className="space-y-2.5">
              <span className="text-[9px] dark:text-zinc-500 text-zinc-400 border-b dark:border-zinc-855 border-zinc-200 pb-1.5 flex justify-between font-bold">
                <span>DETECTION_METADATA_ARRAY</span>
                <span>STATUS: PARSED_OK</span>
              </span>

              {selectedElement ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 border-b dark:border-zinc-855 border-zinc-200 pb-1.5 dark:text-zinc-500 text-zinc-400 text-[10px] font-bold">
                    <span>PARAMETER</span>
                    <span>METRIC_VALUE</span>
                    <span>DESCRIPTOR</span>
                  </div>

                  <div className="grid grid-cols-3">
                    <span className="dark:text-zinc-400 text-zinc-600">element_class</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold uppercase">{selectedElement.type}</span>
                    <span className="dark:text-zinc-500 text-zinc-450 font-sans">Pipeline taxonomy label</span>
                  </div>

                  <div className="grid grid-cols-3">
                    <span className="dark:text-zinc-400 text-zinc-600">class_confidence</span>
                    <span className="dark:text-zinc-300 text-zinc-800 font-semibold">{(selectedElement.confidence * 100).toFixed(2)}%</span>
                    <span className="dark:text-zinc-500 text-zinc-455 font-sans">LMM matching confidence</span>
                  </div>

                  <div className="grid grid-cols-3">
                    <span className="dark:text-zinc-400 text-zinc-600">bounding_box</span>
                    <span className="dark:text-zinc-300 text-zinc-800 font-semibold">[{selectedElement.bbox.join(', ')}]</span>
                    <span className="dark:text-zinc-500 text-zinc-455 font-sans">[ymin, xmin, ymax, xmax]</span>
                  </div>

                  <div className="grid grid-cols-3">
                    <span className="dark:text-zinc-400 text-zinc-600">extraction_context</span>
                    <span className="dark:text-zinc-300 text-zinc-750 col-span-2 truncate font-sans text-xs font-semibold" title={selectedElement.description}>
                      {selectedElement.description}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-24 flex items-center justify-center text-zinc-500 dark:text-zinc-600 font-bold">
                  SELECT_A_BOUNDING_BOX_FOR_CONTEXT
                </div>
              )}
            </div>

            {/* Structured Schema Inspector Controls */}
            <div className="flex justify-between items-center pt-2 border-t dark:border-zinc-855 border-zinc-200">
              <span className="text-[9px] dark:text-zinc-500 text-zinc-400">ENGINE: MULTIMODAL_AGENT</span>
              <button
                disabled={!selectedElement}
                onClick={() => setShowJsonInspector(!showJsonInspector)}
                className="flex items-center space-x-1 border dark:border-zinc-800 border-zinc-350 dark:bg-zinc-950 bg-white px-2.5 py-1 rounded dark:text-zinc-300 text-zinc-700 dark:hover:text-zinc-100 hover:text-zinc-900 disabled:opacity-30 transition-all cursor-pointer font-bold shadow-sm"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showJsonInspector ? 'HIDE_RAW_SCHEMA' : 'INSPECT_JSON_SCHEMA'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* JSON Schema Overlay drawer */}
        {showJsonInspector && selectedElement && (
          <div className="absolute inset-x-0 bottom-0 top-1/2 dark:bg-zinc-950 bg-white border-t dark:border-zinc-800 border-zinc-250 p-4 font-mono text-[10px] dark:text-zinc-400 text-zinc-600 z-20 flex flex-col justify-between shadow-2xl">
            <div className="flex justify-between border-b dark:border-zinc-855 border-zinc-200 pb-2 mb-2">
              <span className="dark:text-zinc-200 text-zinc-800 font-bold">RAW_JSON_METADATA_STREAM: {selectedElement.id}</span>
              <button onClick={() => setShowJsonInspector(false)} className="dark:text-zinc-500 text-zinc-400 hover:dark:text-zinc-300 hover:text-zinc-700 font-bold cursor-pointer">CLOSE_X</button>
            </div>
            <pre className="flex-1 overflow-auto dark:text-emerald-400 text-emerald-600 dark:bg-zinc-900/50 bg-zinc-50 p-2.5 rounded border dark:border-zinc-800 border-zinc-200 custom-scroll font-mono shadow-inner select-text">
              {JSON.stringify({
                element_id: selectedElement.id,
                pipeline_hash: "sha256:4f3c7e9a8b8c7d6e5a4b3c2d1e0f9a8b",
                detected_class: selectedElement.type,
                model_evaluation: {
                  classifier: "gemini-1.5-flash-structure",
                  confidence_index: selectedElement.confidence,
                  segmentation_method: "object_detection_yolov8"
                },
                coordinates: {
                  ymin: selectedElement.bbox[0],
                  xmin: selectedElement.bbox[1],
                  ymax: selectedElement.bbox[2],
                  xmax: selectedElement.bbox[3]
                },
                extracted_data: selectedElement.data
              }, null, 2)}
            </pre>
            <div className="text-[8px] text-zinc-500 mt-2 font-bold select-none">
              RAW_JSON_EXPORTS_READY // CTRL+C TO COPY
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
