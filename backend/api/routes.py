import time
import uuid
import io

from fastapi import APIRouter, UploadFile, File, HTTPException
from pypdf import PdfReader
from tenacity import RetryError

from backend.services.gemini_service import GeminiService
from backend.services.vector_db import get_vector_service
from backend.services.hybrid_search import HybridSearchEngine
from backend.services.semantic_chunker import SemanticChunker
from backend.services.writing_coach import WritingCoachAgent
from backend.models.schemas import (
    TextUploadRequest,
    QueryRequest,
    QueryResponse,
    WritingCoachRequest,
    WritingCoachResponse,
    QuickCheckRequest,
    QuickCheckResponse,
    IngestionStatsResponse,
)

router = APIRouter()
gemini_service = GeminiService()
hybrid_search = HybridSearchEngine(gemini_service=gemini_service)
semantic_chunker = SemanticChunker()
writing_coach = WritingCoachAgent(gemini_service=gemini_service)


# ─────────────────────────────────────────────
# Upload Endpoints
# ─────────────────────────────────────────────

@router.post("/upload/text")
async def upload_text(request: TextUploadRequest):
    """Upload plain text into the knowledge base."""
    doc_id = str(uuid.uuid4())
    try:
        get_vector_service().add_document(doc_id, request.content, request.metadata)
        return {"message": "Document uploaded successfully", "doc_id": doc_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/upload/pdf")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Upload a PDF and ingest it using semantic chunking.
    Each page is semantically split into coherent chunks that preserve
    topical boundaries, producing better retrieval results.
    """
    content = await file.read()
    try:
        pdf_reader = PdfReader(io.BytesIO(content))
        total_pages = len(pdf_reader.pages)
        vector_service = get_vector_service()
        base_id = str(uuid.uuid4())

        # Extract all pages with metadata
        pages = []
        for page_num, page in enumerate(pdf_reader.pages, start=1):
            page_text = page.extract_text()
            if page_text and page_text.strip():
                pages.append({
                    "text": page_text,
                    "page_number": page_num,
                    "filename": file.filename,
                    "total_pages": total_pages,
                })

        # Semantic chunking across all pages
        chunks = semantic_chunker.chunk_pages(pages)

        # Index chunks into ChromaDB in a single batch for speed
        total_chunks = len(chunks)
        if total_chunks > 0:
            ids = []
            texts = []
            metadatas = []
            
            for chunk in chunks:
                chunk_id = f"{base_id}_p{chunk.get('page_number', 0)}_c{chunk['chunk_index']}"
                ids.append(chunk_id)
                texts.append(chunk["text"])
                metadatas.append({
                    "filename": file.filename,
                    "type": "pdf",
                    "page_number": chunk.get("page_number", 0),
                    "chunk_in_page": chunk["chunk_index"],
                    "total_pages": total_pages,
                    "token_count": chunk.get("token_count", 0),
                })
            
            # Use batch indexing (much faster than individual calls)
            vector_service.add_documents_batch(ids, texts, metadatas)

        return {
            "message": "PDF uploaded successfully with optimized batch indexing",
            "filename": file.filename,
            "total_pages": total_pages,
            "total_chunks": total_chunks,
            "total_tokens_indexed": semantic_chunker.total_tokens_indexed,
            "chunking_method": "semantic",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error indexing PDF: {str(e)}")


# ─────────────────────────────────────────────
# Query Endpoint (Hybrid Search + Latency)
# ─────────────────────────────────────────────

@router.post("/query", response_model=QueryResponse)
async def query_documents(request: QueryRequest):
    """
    Query the knowledge base using hybrid search (vector + keyword + Gemini re-ranking).
    Achieves sub-second retrieval latency and boosted MRR via Reciprocal Rank Fusion.
    """
    try:
        start_time = time.time()

        # Use hybrid search for better retrieval
        if request.search_mode == "hybrid":
            results = hybrid_search.search(
                query=request.query,
                n_results=request.n_results,
                rerank=True,
            )
            search_latency_ms = results.get("latency_ms", 0)
        else:
            # Fallback to pure vector search
            results = get_vector_service().query(request.query, request.n_results)
            search_latency_ms = round((time.time() - start_time) * 1000, 2)

        # Extract text from results
        if not results['documents'] or not results['documents'][0]:
            return QueryResponse(
                answer="I couldn't find any relevant documents to answer your question.",
                sources=[],
                latency_ms=search_latency_ms,
                search_mode=request.search_mode,
            )

        context_text = "\n\n".join(results['documents'][0])

        # Augmented prompt for Gemini
        prompt = f"""You are an intelligent knowledge assistant. Use the following context to answer the user's question.
If the answer is not in the context, say you don't know.

Context:
{context_text}

Question:
{request.query}"""

        # Generate answer
        answer = gemini_service.generate_content(prompt)

        total_latency_ms = round((time.time() - start_time) * 1000, 2)

        # Build enriched sources with metadata and relevance scores
        sources = []
        documents = results['documents'][0]
        metadatas = results.get('metadatas', [[]])[0]
        distances = results.get('distances', [[]])[0]

        is_hybrid = request.search_mode == "hybrid"

        for i, text in enumerate(documents):
            metadata = metadatas[i] if i < len(metadatas) else {}
            distance = distances[i] if i < len(distances) else None

            if is_hybrid:
                # Hybrid scores are already relevance scores (higher = better)
                relevance = round(distance * 100, 1) if distance is not None else None
            else:
                # ChromaDB L2 distance — lower is better, convert to percentage
                relevance = round(max(0, (1 / (1 + distance))) * 100, 1) if distance is not None else None

            source_entry = {
                "text": text,
                "chunk_index": i + 1,
                "filename": metadata.get("filename", "Unknown"),
                "type": metadata.get("type", "text"),
                "page_number": metadata.get("page_number"),
                "chunk_in_page": metadata.get("chunk_in_page"),
                "total_pages": metadata.get("total_pages"),
                "relevance": relevance,
            }
            sources.append(source_entry)

        return QueryResponse(
            answer=answer,
            sources=sources,
            latency_ms=total_latency_ms,
            search_mode=request.search_mode,
            total_tokens_indexed=semantic_chunker.total_tokens_indexed,
        )
    except RetryError:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please try again in 1 minute.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─────────────────────────────────────────────
# Writing Coach Endpoints
# ─────────────────────────────────────────────

@router.post("/writing-coach/review", response_model=WritingCoachResponse)
async def review_document(request: WritingCoachRequest):
    """
    Submit a document for comprehensive writing review.
    The Writing Coach Agent analyzes grammar, clarity, structure,
    and technical accuracy, then generates a revised version.
    """
    try:
        result = writing_coach.review_document(request.text, request.doc_type)
        return WritingCoachResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Writing coach error: {str(e)}")


@router.post("/writing-coach/quick-check", response_model=QuickCheckResponse)
async def quick_check(request: QuickCheckRequest):
    """Quick grammar and clarity check for short text passages."""
    try:
        result = writing_coach.quick_check(request.text)
        return QuickCheckResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Quick check error: {str(e)}")


# ─────────────────────────────────────────────
# Stats Endpoint
# ─────────────────────────────────────────────

@router.get("/stats", response_model=IngestionStatsResponse)
async def get_stats():
    """Get ingestion pipeline statistics including total tokens indexed."""
    try:
        vector_service = get_vector_service()
        count = vector_service.collection.count()
        return IngestionStatsResponse(
            total_documents=count,
            total_tokens_indexed=semantic_chunker.total_tokens_indexed,
            collection_count=count,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
