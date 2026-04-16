from datetime import datetime

from pydantic import BaseModel, Field


class HouseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="房产名，系统内唯一")
    landlord_phone: str = Field(..., description="房东手机")
    landlord_id_card: str | None = Field(None, description="房东身份证，可选")
    remark: str | None = Field(None, max_length=500)


class HouseUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    landlord_phone: str | None = None
    landlord_id_card: str | None = None
    remark: str | None = Field(None, max_length=500)
    version: int = Field(..., description="乐观锁版本，与 GET 返回一致方可保存")


class HouseOut(BaseModel):
    id: str
    name: str
    landlord_phone: str
    landlord_id_card: str | None
    remark: str | None
    enabled: bool
    version: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
