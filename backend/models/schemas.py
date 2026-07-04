from pydantic import BaseModel
from typing import List, Optional


class URLUploadRequest(BaseModel):
    url: str


class TextUploadRequest(BaseModel):
    title: str
    content: str
    metadata: Optional[dict] = None


class QueryRequest(BaseModel):
    query: str
    n_results: int = 5
    search_mode: str = "hybrid"  # "hybrid", "vector", "keyword"


class QueryResponse(BaseModel):
    answer: str
    sources: List[dict]
    latency_ms: Optional[float] = None
    search_mode: Optional[str] = None
    total_tokens_indexed: Optional[int] = None


class WritingCoachRequest(BaseModel):
    text: str
    doc_type: str = "technical"  # technical, academic, business, general


class WritingCoachResponse(BaseModel):
    review: str
    revised_text: str
    original_length: int
    doc_type: str


class QuickCheckRequest(BaseModel):
    text: str


class QuickCheckResponse(BaseModel):
    feedback: str
    text_length: int


class IngestionStatsResponse(BaseModel):
    total_documents: int
    total_tokens_indexed: int
    collection_count: int
