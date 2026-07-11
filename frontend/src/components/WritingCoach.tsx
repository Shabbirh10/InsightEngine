import React, { useState } from 'react';
import { FileEdit, ClipboardCheck, Sparkles, BookOpen, AlertCircle, Copy } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../utils/api';

interface WritingCoachProps {}

export const WritingCoach: React.FC<WritingCoachProps> = () => {
  const [inputText, setInputText] = useState('');
  const [docType, setDocType] = useState('technical');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reviewOutput, setReviewOutput] = useState<string | null>(null);
  const [revisedText, setRevisedText] = useState<string | null>(null);
  const [quickCheckOutput, setQuickCheckOutput] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const handleQuickCheck = async () => {
    if (!inputText.trim()) {
      setErrorMsg("Draft editor input is empty. Paste technical draft content first.");
      return;
    }
    setIsProcessing(true);
    setErrorMsg(null);
    setQuickCheckOutput(null);
    setReviewOutput(null);
    setRevisedText(null);

    try {
      const response = await api.writingCoachQuickCheck(inputText);
      setQuickCheckOutput(response.feedback);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`COACH_EXCEPTION: ${err.message || 'FastAPI server check fail.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFullReview = async () => {
    if (!inputText.trim()) {
      setErrorMsg("Draft editor input is empty. Paste technical draft content first.");
      return;
    }
    setIsProcessing(true);
    setErrorMsg(null);
    setQuickCheckOutput(null);
    setReviewOutput(null);
    setRevisedText(null);

    try {
      const response = await api.writingCoachReview(inputText, docType);
      setReviewOutput(response.review);
      setRevisedText(response.revised_text);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`COACH_EXCEPTION: ${err.message || 'FastAPI server check fail.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyToClipboard = () => {
    if (revisedText) {
      navigator.clipboard.writeText(revisedText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full dark:bg-zinc-950 bg-zinc-50 font-mono text-[11px] overflow-hidden select-none transition-colors duration-150">
      {/* Header Controls */}
      <div className="h-10 dark:bg-zinc-900 bg-zinc-200 border-b dark:border-zinc-800 border-zinc-300 px-4 flex items-center justify-between font-mono text-xs shrink-0 select-none">
        <div className="flex items-center space-x-2 dark:text-zinc-300 text-zinc-800 font-bold">
          <FileEdit className="w-3.5 h-3.5 dark:text-zinc-500 text-zinc-400" />
          <span>WRITING_COACH_DAEMON</span>
        </div>
        <div className="flex items-center space-x-1.5 text-zinc-500">
          <span className="text-[10px] dark:bg-emerald-950/20 bg-emerald-50 text-emerald-600 dark:text-emerald-450 border border-emerald-555 dark:border-emerald-900/50 px-1.5 py-0.5 rounded font-extrabold shadow-sm">
            COACH_AGENT_ONLINE
          </span>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Hand Panel: Editor Draft & Tuning */}
        <div className="w-full md:w-1/2 border-r dark:border-zinc-800 border-zinc-250 p-4 flex flex-col justify-between overflow-y-auto custom-scroll space-y-4 dark:bg-zinc-950/20 bg-zinc-50/10">
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-[10px] dark:text-zinc-500 text-zinc-450 border-b dark:border-zinc-900 border-zinc-200 pb-1.5 flex justify-between items-center shrink-0 font-bold select-none">
              <span>DRAFT_EDITOR_INPUT</span>
              <span>CHAR_COUNT: {inputText.length}</span>
            </div>

            {/* Document type selection */}
            <div className="flex items-center space-x-3 dark:bg-zinc-900 bg-zinc-150 border dark:border-zinc-800 border-zinc-250 p-2.5 rounded shrink-0 select-none shadow-sm">
              <span className="dark:text-zinc-400 text-zinc-650 font-bold">DOC_TAXONOMY:</span>
              <div className="flex gap-1.5">
                {['technical', 'academic', 'business', 'general'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDocType(type)}
                    className={`px-2.5 py-1 rounded text-[10px] uppercase font-bold border tracking-tighter transition-all cursor-pointer shadow-sm ${
                      docType === type
                        ? 'dark:bg-zinc-950 bg-white dark:border-zinc-700 border-zinc-300 dark:text-emerald-450 text-emerald-650 font-extrabold'
                        : 'dark:bg-zinc-950 bg-white dark:border-zinc-900 border-zinc-200 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Editor Textarea */}
            <div className="flex-1 flex flex-col min-h-[250px]">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Paste the technical report, code analysis, or system architecture review draft text here for automated review..."
                className="w-full flex-1 dark:bg-zinc-950 bg-white border dark:border-zinc-850 border-zinc-300 hover:border-zinc-455 focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/10 focus:outline-none rounded p-3.5 text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 dark:placeholder-zinc-700 leading-relaxed font-sans text-sm resize-none select-text shadow-sm font-medium"
              />
            </div>
          </div>

          {/* Action Trigger Row */}
          <div className="space-y-3 shrink-0 select-none">
            {errorMsg && (
              <div className="p-2.5 dark:bg-red-950/20 bg-red-50 border dark:border-red-900/50 border-red-200 rounded flex items-start space-x-2 text-red-650 dark:text-red-400 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleQuickCheck}
                disabled={isProcessing}
                className="py-3 rounded dark:bg-zinc-900 bg-zinc-150 border dark:border-zinc-850 border-zinc-300 hover:dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-750 dark:text-zinc-300 flex items-center justify-center space-x-2 font-bold transition-all disabled:opacity-40 shadow-sm cursor-pointer"
              >
                <span>⚡ QUICK GRAMMAR SCAN</span>
              </button>
              <button
                type="button"
                onClick={handleFullReview}
                disabled={isProcessing}
                className="py-3 rounded dark:bg-emerald-950/20 bg-emerald-50 border dark:border-emerald-900/50 border-emerald-300 hover:dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-650 dark:text-emerald-400 flex items-center justify-center space-x-2 font-bold transition-all disabled:opacity-40 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                <span>📝 RUN FULL CRITIQUE</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Hand Panel: Analysis Outputs */}
        <div className="w-full md:w-1/2 flex flex-col overflow-hidden dark:bg-zinc-950 bg-white">
          {isProcessing ? (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-550 space-y-2 select-none">
              <span className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span>COACH_AGENT_ANALYZING_DRAFT...</span>
            </div>
          ) : !reviewOutput && !revisedText && !quickCheckOutput ? (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-600 p-8 text-center space-y-2.5 select-none">
              <BookOpen className="w-8 h-8 text-zinc-400 dark:text-zinc-700" />
              <div className="dark:text-zinc-400 text-zinc-800 font-bold text-sm">No Analysis Loaded</div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-600 max-w-[280px]">
                Paste a text passage on the left pane and trigger a validation scanning command to receive reports.
              </p>
            </div>
          ) : quickCheckOutput ? (
            // Render Quick Grammar Check Output
            <div className="flex-1 p-4 overflow-y-auto custom-scroll flex flex-col space-y-3">
              <div className="text-[10px] dark:text-zinc-500 text-zinc-450 border-b dark:border-zinc-900 border-zinc-200 pb-1.5 flex justify-between font-mono font-bold select-none">
                <span>QUICK_GRAMMAR_CHECK_OUTPUT</span>
                <span>STATUS: COMPLETE</span>
              </div>
              <div className="dark:bg-zinc-900/25 bg-zinc-50 border dark:border-zinc-900 border-zinc-200 p-4 rounded text-left overflow-y-auto flex-1 custom-scroll shadow-inner">
                <div className="prose prose-sm dark:prose-invert prose-zinc max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{quickCheckOutput}</ReactMarkdown>
                </div>
              </div>
            </div>
          ) : (
            // Render Side-by-Side Detailed Review + Revised Copy
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Detailed Review (Top/Left Half or Tab style toggle) */}
              <div className="flex-1 min-h-[50%] p-4 border-b dark:border-zinc-800 border-zinc-200 flex flex-col overflow-hidden">
                <div className="text-[10px] dark:text-zinc-500 text-zinc-450 border-b dark:border-zinc-900 border-zinc-200 pb-1.5 flex justify-between font-mono shrink-0 mb-3 font-bold select-none">
                  <span>CRITIQUE_REPORT</span>
                  <span>CONFIDENCE: 98.2%</span>
                </div>
                <div className="flex-1 dark:bg-zinc-900/20 bg-zinc-50 border dark:border-zinc-900 border-zinc-200 p-3.5 rounded text-left overflow-y-auto custom-scroll select-text shadow-inner">
                  {reviewOutput && (
                    <div className="prose prose-sm dark:prose-invert prose-zinc max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{reviewOutput}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>

              {/* Revised text block (Bottom/Right Half) */}
              <div className="flex-1 min-h-[40%] p-4 flex flex-col overflow-hidden dark:bg-zinc-950 bg-white">
                <div className="text-[10px] dark:text-zinc-500 text-zinc-450 border-b dark:border-zinc-900 border-zinc-200 pb-1.5 flex justify-between font-mono shrink-0 mb-3 items-center font-bold select-none">
                  <span>REVISED_COPY</span>
                  <button
                    onClick={handleCopyToClipboard}
                    className="flex items-center space-x-1 border dark:border-zinc-850 border-zinc-300 dark:bg-zinc-900 bg-zinc-100 px-2.5 py-1 rounded text-[10px] dark:text-zinc-400 text-zinc-650 hover:dark:text-zinc-100 hover:text-zinc-900 transition-colors shadow-sm cursor-pointer"
                  >
                    {copySuccess ? (
                      <>
                        <ClipboardCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">COPIED_TO_CLIPBOARD</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        <span>COPY_REVISED_TEXT</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex-1 dark:bg-zinc-900/35 bg-zinc-50/50 border dark:border-zinc-900 border-zinc-200 rounded p-3 overflow-y-auto custom-scroll shadow-inner">
                  {revisedText && (
                    <div className="prose prose-sm dark:prose-invert prose-zinc max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{revisedText}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
