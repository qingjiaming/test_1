from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.exceptions import http_unauthorized
from app.services.store import state

security = HTTPBearer(auto_error=False)


def get_current_username(
    cred: HTTPAuthorizationCredentials | None = Depends(security),
) -> str:
    if cred is None or cred.scheme.lower() != "bearer":
        raise http_unauthorized()
    username = state.tokens.get(cred.credentials)
    if not username:
        raise http_unauthorized()
    return username
