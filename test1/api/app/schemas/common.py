from pydantic import BaseModel, Field


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="秒")


class ApiMessage(BaseModel):
    message: str
    code: str | None = None


class ApiError(BaseModel):
    code: str
    message: str
