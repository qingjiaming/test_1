from pydantic import BaseModel, Field


class FeeItemsSave(BaseModel):
    house_id: str
    items: list[str] = Field(
        ...,
        min_length=1,
        max_length=4,
        description="1～4 个收费项目名称",
    )
    version: int = Field(..., description="房产当前版本，与 GET 一致方可保存")
