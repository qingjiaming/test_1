from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.exceptions import http_conflict, http_not_found, http_validation
from app.core.rules import validate_fee_item_labels
from app.core.security import get_current_username
from app.db.database import get_db
from app.db.models import House
from app.schemas.common import ApiMessage
from app.schemas.fee import FeeItemsSave
from app.services.store import utcnow

router = APIRouter(prefix="/fee-items", tags=["收费项目"])


@router.put("", response_model=ApiMessage, summary="保存某房产的收费项目（1～4 项）")
def save_fee_items(
    body: FeeItemsSave,
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> ApiMessage:
    err = validate_fee_item_labels(body.items)
    if err:
        raise http_validation(err)
    h = db.get(House, body.house_id)
    if not h:
        raise http_not_found("房产")
    if h.version != body.version:
        raise http_conflict("数据已被修改，请刷新后重试")
    h.fee_items_json = [x.strip() for x in body.items]
    h.version += 1
    h.updated_at = utcnow()
    db.commit()
    return ApiMessage(message="保存成功", code="OK")
