import os
import sys
import subprocess
import asyncio
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, WebSocket, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from backend.core.config import get_settings
from backend.api.routes import router

STREAMLIT_PORT = 8501
STREAMLIT_URL = f"http://127.0.0.1:{STREAMLIT_PORT}"

streamlit_process = None


@asynccontextmanager
async def lifespan(app):
    global streamlit_process
    frontend_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "frontend",
        "app.py",
    )
    streamlit_process = subprocess.Popen(
        [
            sys.executable, "-m", "streamlit", "run",
            frontend_path,
            "--server.port", str(STREAMLIT_PORT),
            "--server.headless", "true",
            "--server.address", "127.0.0.1",
            "--browser.gatherUsageStats", "false",
            "--server.enableCORS", "false",
            "--server.enableXsrfProtection", "false",
        ],
        env={**os.environ, "API_URL": "http://127.0.0.1:8000/api/v1"},
    )
    # Wait for Streamlit to be ready
    for _ in range(30):
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(f"{STREAMLIT_URL}/_stcore/health")
                if resp.status_code == 200:
                    break
        except Exception:
            pass
        await asyncio.sleep(1)
    yield
    if streamlit_process:
        streamlit_process.terminate()
        streamlit_process.wait()


settings = get_settings()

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


# ---------- Reverse proxy to Streamlit ----------

HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate",
    "proxy-authorization", "te", "trailers",
    "transfer-encoding", "upgrade",
}


@app.api_route(
    "/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
)
async def proxy_http(request: Request, path: str):
    """Proxy all non-API HTTP requests to the Streamlit subprocess."""
    target_url = f"{STREAMLIT_URL}/{path}"
    headers = dict(request.headers)
    headers.pop("host", None)

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            resp = await client.request(
                method=request.method,
                url=target_url,
                headers=headers,
                content=await request.body(),
                params=request.query_params,
                follow_redirects=False,
            )
        except httpx.ConnectError:
            return Response(content="Streamlit is starting up...", status_code=503)

    filtered_headers = {
        k: v for k, v in resp.headers.multi_items()
        if k.lower() not in HOP_BY_HOP and k.lower() != "content-encoding"
    }

    return Response(
        content=resp.content,
        status_code=resp.status_code,
        headers=dict(filtered_headers),
    )


@app.websocket("/{path:path}")
async def proxy_ws(websocket: WebSocket, path: str):
    """Proxy WebSocket connections to Streamlit."""
    await websocket.accept()

    ws_url = f"ws://127.0.0.1:{STREAMLIT_PORT}/{path}"
    try:
        import websockets
        async with websockets.connect(ws_url) as ws_streamlit:
            async def forward_to_streamlit():
                try:
                    while True:
                        data = await websocket.receive_text()
                        await ws_streamlit.send(data)
                except Exception:
                    pass

            async def forward_to_client():
                try:
                    async for message in ws_streamlit:
                        if isinstance(message, str):
                            await websocket.send_text(message)
                        else:
                            await websocket.send_bytes(message)
                except Exception:
                    pass

            await asyncio.gather(forward_to_client(), forward_to_streamlit())
    except Exception:
        pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
