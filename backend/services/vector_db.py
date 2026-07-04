import chromadb
from chromadb.config import Settings
from backend.core.config import get_settings
from backend.services.gemini_service import GeminiService

settings = get_settings()

# Module-level singleton — initialized lazily after ChromaDB cleanup
_vector_service_instance: "VectorDBService | None" = None

class VectorDBService:
    def __init__(self):
        self.client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIRECTORY)
        self.collection = self.client.get_or_create_collection(name="documents")
        self.gemini_service = GeminiService()

    def add_document(self, doc_id: str, text: str, metadata: dict = None):
        embedding = self.gemini_service.get_embedding(text)
        if not embedding:
            raise ValueError("Failed to generate embedding")
        
        self.collection.add(
            documents=[text],
            metadatas=[metadata or {}],
            ids=[doc_id],
            embeddings=[embedding]
        )

    def add_documents_batch(self, ids: list[str], texts: list[str], metadatas: list[dict]):
        """Add multiple documents in a single batch operation."""
        if not ids:
            return
            
        embeddings = self.gemini_service.get_embeddings_batch(texts)
        if not embeddings or len(embeddings) != len(texts):
            raise ValueError("Failed to generate batch embeddings")
            
        self.collection.add(
            documents=texts,
            metadatas=metadatas,
            ids=ids,
            embeddings=embeddings
        )

    def query(self, query_text: str, n_results: int = 5):
        embedding = self.gemini_service.get_embedding(query_text)
        if not embedding:
            raise ValueError("Failed to generate embedding for query")

        results = self.collection.query(
            query_embeddings=[embedding],
            n_results=n_results
        )
        return results

def reset_vector_service():
    """Re-create the VectorDBService singleton (call after wiping chroma_db)."""
    global _vector_service_instance
    _vector_service_instance = VectorDBService()
    return _vector_service_instance

def get_vector_service() -> VectorDBService:
    """Get the current VectorDBService singleton, creating it if needed."""
    global _vector_service_instance
    if _vector_service_instance is None:
        _vector_service_instance = VectorDBService()
    return _vector_service_instance
