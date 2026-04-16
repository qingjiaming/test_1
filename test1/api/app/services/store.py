from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class AppState:
    """进程内存储：登录演示账号与 token；业务数据在数据库。"""

    users: dict[str, str] = field(default_factory=dict)  # username -> password（演示）
    tokens: dict[str, str] = field(default_factory=dict)  # token -> username


state = AppState()


def init_demo_data() -> None:
    if state.users:
        return
    state.users["admin"] = "admin123"  # 演示账号，生产必须使用哈希


def new_id() -> str:
    return uuid.uuid4().hex


def new_token() -> str:
    return secrets.token_urlsafe(32)
