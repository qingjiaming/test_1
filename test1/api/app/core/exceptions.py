from fastapi import HTTPException, status

from app.core.rules import ErrorCode


def http_validation(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={"code": ErrorCode.VALIDATION.value, "message": detail},
    )


def http_unauthorized(message: str = "未登录或令牌无效") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": ErrorCode.UNAUTHORIZED.value, "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


def http_invalid_login(message: str = "用户名或密码错误") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": ErrorCode.UNAUTHORIZED.value, "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


def http_not_found(entity: str = "资源") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail={"code": ErrorCode.NOT_FOUND.value, "message": f"{entity}不存在"},
    )


def http_duplicate(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": ErrorCode.DUPLICATE.value, "message": message},
    )


def http_conflict(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": ErrorCode.CONFLICT.value, "message": message},
    )
