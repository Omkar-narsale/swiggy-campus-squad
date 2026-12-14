from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Storage
    database_url: str = "sqlite:///./campus_squad.db"

    # Auth
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 1 week for the demo

    # Demo behaviour
    demo_mode: bool = True  # exposes the generated OTP in API responses
    otp_expiry_minutes: int = 30
    max_otp_attempts: int = 5

    # Swiggy MCP endpoints
    swiggy_mcp_food_url: str = "https://mcp.swiggy.com/food"
    swiggy_mcp_instamart_url: str = "https://mcp.swiggy.com/im"
    swiggy_mcp_dineout_url: str = "https://mcp.swiggy.com/dineout"
    swiggy_mcp_scenes_url: str = "https://mcp.swiggy.com/scenes"
    swiggy_mcp_token: str | None = None
    swiggy_mcp_enabled: bool = True
    swiggy_mcp_timeout_seconds: float = 15.0

    # AI (optional: falls back to the deterministic engine)
    groq_api_key: str | None = None
    groq_model: str = "openai/gpt-oss-120b"
    groq_max_tokens: int = 2048

    # Swiggy OAuth (PKCE + dynamic client registration)
    swiggy_oauth_redirect_uri: str = "http://localhost:8000/swiggy/auth/callback"
    swiggy_oauth_client_id: str | None = None
    frontend_base_url: str = "http://localhost:5173"

    # Catalog cache
    catalog_cache_ttl_seconds: int = 600

    # CORS (Vite dev server + GitHub Pages frontend)
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://vedantpawar.github.io",
    ]


settings = Settings()
