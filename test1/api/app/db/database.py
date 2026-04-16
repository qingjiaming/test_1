from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.db.base import Base

# SQLite 需要 check_same_thread=False 才能在多线程（如 uvicorn workers）下使用同一连接池配置；
# 生产环境建议使用 PostgreSQL/MySQL。
_connect_args = {}
if settings.database_url.startswith("sqlite"):
    _connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    echo=settings.database_echo,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI 依赖：每个请求一个 Session，结束时关闭。"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """创建表（开发用）。上线请用 Alembic 迁移。"""
    # 确保模型已注册到 metadata
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
