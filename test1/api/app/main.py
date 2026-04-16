from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.rules import ErrorCode
from app.routers import auth, fee_items, houses
from app.db.database import init_db
from app.services.store import init_demo_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_demo_data()
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
    description="""
## 公寓出租管理系统 API（v1）

- 除登录外，接口需携带 `Authorization: Bearer <token>`。
- 写操作使用 **乐观锁**：请求体或查询参数中的 `version` 须与当前资源一致，否则返回 `409 CONFLICT`。
- 错误体格式：`{"detail": {"code": "...", "message": "..."}}`（校验错误可能为 Pydantic 默认结构）。

业务规则见代码模块 `app.core.rules`。
""",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "code": ErrorCode.VALIDATION.value,
                "message": "请求参数不符合约定",
                "errors": exc.errors(),
            }
        },
    )


app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(houses.router, prefix=settings.api_v1_prefix)
app.include_router(fee_items.router, prefix=settings.api_v1_prefix)


@app.get("/health", tags=["系统"])
def health() -> dict[str, str]:
    return {"status": "ok"}
