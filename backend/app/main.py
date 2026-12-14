import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session

from .config import settings
from .database import engine, init_db
from .routers import (
    analytics,
    app_config,
    auth,
    baskets,
    catalog,
    demand,
    offers,
    orders,
    pickup,
    squads,
    swiggy_auth,
)
from .seed import seed_all
from .services.catalog_sync import sync_catalog
from .services.mcp_client import mcp_client
from .services.realtime import manager


async def _bootstrap_mcp() -> None:
    """Sync at startup only when a server-level token is configured.

    Per-user OAuth tokens are synced on demand from their owner's requests.
    """
    if not settings.swiggy_mcp_token:
        return
    tools = await mcp_client.discover_tools()
    if not tools:
        return
    with Session(engine) as session:
        await sync_catalog(session, settings.swiggy_mcp_token)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    manager.bind_loop(asyncio.get_running_loop())
    init_db()
    with Session(engine) as session:
        seed_all(session)

    mcp_task = None
    if settings.swiggy_mcp_enabled:
        # Discover + sync Swiggy MCP in the background so startup is never blocked.
        mcp_task = asyncio.create_task(_bootstrap_mcp())

    yield

    if mcp_task and not mcp_task.done():
        mcp_task.cancel()


app = FastAPI(
    title="Swiggy Campus Squad API",
    version="0.1.0",
    description="Backend for the Swiggy Campus Squad campus food ecosystem prototype.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(app_config.router)
app.include_router(catalog.router)
app.include_router(baskets.router)
app.include_router(squads.router)
app.include_router(orders.router)
app.include_router(offers.router)
app.include_router(demand.router)
app.include_router(pickup.router)
app.include_router(analytics.router)
app.include_router(swiggy_auth.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "service": "swiggy-campus-squad-api"}
