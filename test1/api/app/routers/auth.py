from datetime import timedelta

from fastapi import APIRouter

from app.core.config import settings
from app.core.exceptions import http_invalid_login, http_validation
from app.core.rules import RULE_NONEMPTY
from app.schemas.auth import LoginIn
from app.schemas.common import TokenOut
from app.services.store import init_demo_data, new_token, state

router = APIRouter(prefix="/auth", tags=["认证"])


@router.post("/login", response_model=TokenOut, summary="登录（演示：账号密码非空即可）")
def login(body: LoginIn) -> TokenOut:
    """
    规则：账号、密码均不能为空（对应登录参数校验用例）。
    演示环境固定账号：admin / admin123。
    """
    init_demo_data()
    u = (body.username or "").strip()
    p = (body.password or "").strip()
    if not u or not p:
        raise http_validation(RULE_NONEMPTY)
    expected = state.users.get(u)
    if expected is None or p != expected:
        raise http_invalid_login()
    token = new_token()
    state.tokens[token] = u
    return TokenOut(
        access_token=token,
        expires_in=int(timedelta(minutes=settings.access_token_expire_minutes).total_seconds()),
    )
