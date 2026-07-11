import shutil
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.core.config import get_settings
from backend.api.routes import router
from backend.services.vector_db import reset_vector_service

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Clear ChromaDB on startup so each run starts with a fresh database
    chroma_path = settings.CHROMA_PERSIST_DIRECTORY
    if os.path.exists(chroma_path):
        shutil.rmtree(chroma_path)
        print(f"✅ Cleared old ChromaDB data at '{chroma_path}'")
    else:
        print(f"ℹ️  No existing ChromaDB data found at '{chroma_path}', starting fresh")
    # Re-initialize the vector service with a fresh ChromaDB client
    vector_service = reset_vector_service()
    print("✅ Fresh ChromaDB instance ready")
    
    # Auto-ingest sample paper mock so default UI state is queryable
    sample_text = (
        "Attention Is All You Need. Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Lukasz Kaiser, Illia Polosukhin. "
        "Abstract: The dominant sequence transduction models are based on complex recurrent or convolutional neural networks in an encoder-decoder configuration. "
        "The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, "
        "based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to "
        "be superior in quality while being more parallelizable and requiring significantly less time to train. "
        "1 Introduction: Recurrent neural networks, long short-term memory and gated recurrent neural networks in particular, have been firmly established as state of "
        "the art approaches in sequence modeling and transduction problems."
    )
    try:
        vector_service.add_documents_batch(
            texts=[sample_text],
            metadatas=[{"source": "attention_is_all_you_need.pdf"}],
            ids=["sample_doc_1"]
        )
        print("✅ Ingested 'Attention Is All You Need' sample paper for default querying")
    except Exception as e:
        print(f"⚠️ Failed to ingest sample paper: {e}")
        
    yield

app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api/v1")

@app.get("/health")
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
