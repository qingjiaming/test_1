from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "公寓出租管理 API"
    api_v1_prefix: str = "/api/v1"
    # 示例：sqlite 本地文件 | PostgreSQL: postgresql+psycopg://用户:密码@主机:5432/库名
    database_url: str = "sqlite:///./app.db"
    database_echo: bool = False  # True 时在控制台打印 SQL，调试用
    # 演示用固定密钥；生产请改为环境变量并配合真实 JWT
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 60 * 24
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
