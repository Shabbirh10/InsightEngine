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
    reset_vector_service()
    print("✅ Fresh ChromaDB instance ready")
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
