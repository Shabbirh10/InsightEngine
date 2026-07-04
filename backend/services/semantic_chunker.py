"""
Semantic Chunking Engine (Optimized)
=====================================
Splits documents based on meaning/topic shifts using LOCAL similarity computation
(no API calls). Uses word-overlap (Jaccard similarity) between consecutive sentence
windows to detect topic boundaries — runs in milliseconds rather than minutes.

Gemini embeddings are only generated once per final chunk at indexing time.
"""

import re
from typing import Optional


class SemanticChunker:
    """
    Fast semantic chunker using local NLP heuristics.

    Algorithm:
    1. Detect natural sections (headings, double newlines, paragraph breaks)
    2. Split remaining text into sentences
    3. Compute Jaccard similarity between consecutive sentence windows
    4. Detect breakpoints where similarity drops (topic shift)
    5. Merge sentences between breakpoints, respecting max/min token limits
    """

    def __init__(
        self,
        max_chunk_tokens: int = 500,
        min_chunk_tokens: int = 50,
        similarity_threshold: float = 0.15,
        buffer_size: int = 2,
    ):
        self.max_chunk_tokens = max_chunk_tokens
        self.min_chunk_tokens = min_chunk_tokens
        self.similarity_threshold = similarity_threshold
        self.buffer_size = buffer_size
        self._total_tokens_indexed = 0

    @property
    def total_tokens_indexed(self) -> int:
        return self._total_tokens_indexed

    def chunk_text(self, text: str) -> list[dict]:
        """
        Split text into semantically coherent chunks using local heuristics.
        Returns: [{"text": ..., "token_count": ..., "chunk_index": ...}]
        """
        if not text or not text.strip():
            return []

        total_tokens = self._estimate_tokens(text)

        # Short text → single chunk
        if total_tokens <= self.max_chunk_tokens:
            self._total_tokens_indexed += total_tokens
            return [{"text": text.strip(), "token_count": total_tokens, "chunk_index": 1}]

        # Step 1: Try section-based splitting first (headings, double newlines)
        sections = self._split_by_sections(text)

        # Step 2: For each section, apply sentence-level semantic splitting
        all_chunks = []
        for section in sections:
            section_tokens = self._estimate_tokens(section)

            if section_tokens <= self.max_chunk_tokens:
                all_chunks.append(section)
            else:
                # Apply sentence-level semantic splitting
                sub_chunks = self._semantic_sentence_split(section)
                all_chunks.extend(sub_chunks)

        # Step 3: Merge tiny chunks and enforce limits
        final_chunks = self._merge_and_finalize(all_chunks)

        # Build result
        result = []
        for i, chunk_text in enumerate(final_chunks):
            token_count = self._estimate_tokens(chunk_text)
            self._total_tokens_indexed += token_count
            result.append({
                "text": chunk_text,
                "token_count": token_count,
                "chunk_index": i + 1,
            })

        return result

    def chunk_pages(self, pages: list[dict]) -> list[dict]:
        """
        Chunk multiple pages, preserving page metadata.
        Input:  [{"text": ..., "page_number": ..., "filename": ...}, ...]
        Output: [{"text": ..., "token_count": ..., "page_number": ..., ...}, ...]
        """
        all_chunks = []
        global_chunk_idx = 0

        for page_info in pages:
            page_text = page_info.get("text", "")
            if not page_text.strip():
                continue

            chunks = self.chunk_text(page_text)

            for chunk in chunks:
                global_chunk_idx += 1
                enriched = {
                    **chunk,
                    "chunk_index": global_chunk_idx,
                    "page_number": page_info.get("page_number"),
                    "filename": page_info.get("filename"),
                    "total_pages": page_info.get("total_pages"),
                }
                all_chunks.append(enriched)

        return all_chunks

    # ─── Internal Methods ─────────────────────────

    def _split_by_sections(self, text: str) -> list[str]:
        """Split by natural document structure: headings, double newlines, etc."""
        # Split on patterns that indicate section breaks:
        # - Lines that look like headings (ALL CAPS, numbered sections, etc.)
        # - Double newlines (paragraph breaks)
        # - Lines starting with Roman numerals, letters, or numbers followed by period
        pattern = r'(?:\n\s*\n)|(?:\n(?=[A-Z][A-Z\s]{5,}\n))|(?:\n(?=\d+\.\s+[A-Z]))|(?:\n(?=[IVXLC]+\.\s))'
        parts = re.split(pattern, text)

        # Filter empty parts
        return [p.strip() for p in parts if p and p.strip()]

    def _semantic_sentence_split(self, text: str) -> list[str]:
        """
        Split text at sentence boundaries where topic shifts are detected
        using word-overlap (Jaccard) similarity — no API calls needed.
        """
        sentences = self._split_into_sentences(text)

        if len(sentences) <= 2:
            return [text.strip()]

        # Build sentence windows
        windows = []
        for i in range(len(sentences)):
            start = max(0, i - self.buffer_size // 2)
            end = min(len(sentences), i + self.buffer_size // 2 + 1)
            window = " ".join(sentences[start:end])
            windows.append(window)

        # Compute Jaccard similarity between consecutive windows
        similarities = []
        for i in range(len(windows) - 1):
            sim = self._jaccard_similarity(windows[i], windows[i + 1])
            similarities.append(sim)

        # Find breakpoints where similarity drops below threshold
        breakpoints = self._find_breakpoints(similarities)

        # Build chunks from breakpoints
        boundaries = [0] + breakpoints + [len(sentences)]
        chunks = []

        for i in range(len(boundaries) - 1):
            start = boundaries[i]
            end = boundaries[i + 1]
            chunk = " ".join(sentences[start:end]).strip()
            if chunk:
                chunks.append(chunk)

        return chunks if chunks else [text.strip()]

    def _find_breakpoints(self, similarities: list[float]) -> list[int]:
        """Find indices where topic shifts occur based on similarity drops."""
        if not similarities:
            return []

        # Adaptive threshold: use the lower of configured threshold or mean - 0.5*std
        mean_sim = sum(similarities) / len(similarities)
        variance = sum((s - mean_sim) ** 2 for s in similarities) / len(similarities)
        std_sim = variance ** 0.5
        adaptive = max(self.similarity_threshold, mean_sim - 0.5 * std_sim)

        breakpoints = []
        for i, sim in enumerate(similarities):
            if sim < adaptive:
                breakpoints.append(i + 1)

        return breakpoints

    def _merge_and_finalize(self, chunks: list[str]) -> list[str]:
        """Merge chunks that are too small, split chunks that are too large."""
        final = []

        for chunk in chunks:
            tokens = self._estimate_tokens(chunk)

            if tokens > self.max_chunk_tokens:
                # Force split oversized chunks
                sub = self._force_split(chunk)
                final.extend(sub)
            elif tokens < self.min_chunk_tokens and final:
                # Merge with previous chunk if too small
                prev_tokens = self._estimate_tokens(final[-1])
                if prev_tokens + tokens <= self.max_chunk_tokens:
                    final[-1] = final[-1] + "\n\n" + chunk
                else:
                    final.append(chunk)
            else:
                final.append(chunk)

        return final

    def _split_into_sentences(self, text: str) -> list[str]:
        """Split text into sentences."""
        # Protect common abbreviations
        text = re.sub(r'(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|etc|vs|i\.e|e\.g|Fig|Eq|Ref|No)\.',
                       r'\1<DOT>', text)
        sentences = re.split(r'(?<=[.!?])\s+', text)
        sentences = [s.replace('<DOT>', '.').strip() for s in sentences]
        return [s for s in sentences if s and len(s) > 5]

    def _jaccard_similarity(self, text_a: str, text_b: str) -> float:
        """Compute Jaccard similarity between two text strings (word-level)."""
        words_a = set(self._tokenize(text_a))
        words_b = set(self._tokenize(text_b))

        if not words_a or not words_b:
            return 0.0

        intersection = words_a & words_b
        union = words_a | words_b

        return len(intersection) / len(union) if union else 0.0

    def _tokenize(self, text: str) -> list[str]:
        """Simple tokenizer with stopword removal."""
        text = text.lower()
        text = re.sub(r'[^\w\s]', ' ', text)
        tokens = text.split()
        stopwords = {
            'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
            'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
            'should', 'may', 'might', 'can', 'to', 'of', 'in', 'for', 'on', 'with',
            'at', 'by', 'from', 'as', 'into', 'through', 'and', 'but', 'or', 'not',
            'so', 'it', 'its', 'this', 'that', 'these', 'those', 'i', 'we', 'you',
            'he', 'she', 'they', 'them', 'their', 'our', 'my', 'your', 'his', 'her',
        }
        return [t for t in tokens if t not in stopwords and len(t) > 1]

    def _force_split(self, text: str) -> list[str]:
        """Force split oversized text at sentence boundaries."""
        sentences = self._split_into_sentences(text)
        chunks = []
        current = []
        current_tokens = 0

        for sent in sentences:
            sent_tokens = self._estimate_tokens(sent)
            if current_tokens + sent_tokens > self.max_chunk_tokens and current:
                chunks.append(" ".join(current))
                current = [sent]
                current_tokens = sent_tokens
            else:
                current.append(sent)
                current_tokens += sent_tokens

        if current:
            chunks.append(" ".join(current))

        return chunks

    def _estimate_tokens(self, text: str) -> int:
        """Estimate token count (~1 token per 4 characters for English)."""
        return max(1, len(text) // 4)
