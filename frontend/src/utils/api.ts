export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
export const API_URL = `${API_BASE_URL}/api/v1`;

export interface QuerySource {
  text: string;
  chunk_index: number;
  filename: string;
  type: string;
  page_number: number | null;
  chunk_in_page: number | null;
  total_pages: number | null;
  relevance: number | null;
}

export interface QueryResponse {
  answer: string;
  sources: QuerySource[];
  latency_ms: number | null;
  search_mode: string | null;
  total_tokens_indexed: number | null;
}

export interface UploadResponse {
  message: string;
  filename: string;
  total_pages: number;
  total_chunks: number;
  total_tokens_indexed: number;
  chunking_method: string;
}

export interface StatsResponse {
  total_documents: number;
  total_tokens_indexed: number;
  collection_count: number;
}

export interface WritingCoachResponse {
  review: string;
  revised_text: string;
  original_length: number;
  doc_type: string;
}

export interface QuickCheckResponse {
  feedback: string;
  text_length: number;
}

export const api = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      const data = await res.json();
      return data.status === 'ok';
    } catch {
      return false;
    }
  },

  async getStats(): Promise<StatsResponse> {
    const res = await fetch(`${API_URL}/stats`);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  async uploadPdf(file: File, onProgress?: (percent: number) => void): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    // Standard fetch doesn't support progress indicators, but we can simulate the progress bar during upload stages.
    if (onProgress) onProgress(30);
    const res = await fetch(`${API_URL}/upload/pdf`, {
      method: 'POST',
      body: formData,
    });
    if (onProgress) onProgress(80);

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || `Upload failed with status ${res.status}`);
    }
    
    if (onProgress) onProgress(100);
    return res.json();
  },

  async query(query: string, searchMode = 'hybrid', nResults = 5): Promise<QueryResponse> {
    const res = await fetch(`${API_URL}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, search_mode: searchMode, n_results: nResults }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || `Query failed with status ${res.status}`);
    }
    return res.json();
  },

  async writingCoachReview(text: string, docType = 'technical'): Promise<WritingCoachResponse> {
    const res = await fetch(`${API_URL}/writing-coach/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, doc_type: docType }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || `Coach review failed with status ${res.status}`);
    }
    return res.json();
  },

  async writingCoachQuickCheck(text: string): Promise<QuickCheckResponse> {
    const res = await fetch(`${API_URL}/writing-coach/quick-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || `Quick check failed with status ${res.status}`);
    }
    return res.json();
  }
};
