from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import http_conflict, http_duplicate, http_not_found, http_validation
from app.core.rules import (
    normalize_house_name,
    validate_house_name,
    validate_id_card,
    validate_phone,
)
from app.core.security import get_current_username
from app.db.database import get_db
from app.db.models import House
from app.schemas.house import HouseCreate, HouseOut, HouseUpdate
from app.services.store import new_id, utcnow

router = APIRouter(prefix="/houses", tags=["房产管理"])


def _to_out(h: House) -> HouseOut:
    return HouseOut(
        id=h.id,
        name=h.name,
        landlord_phone=h.landlord_phone,
        landlord_id_card=h.landlord_id_card,
        remark=h.remark,
        enabled=h.enabled,
        version=h.version,
        created_at=h.created_at,
        updated_at=h.updated_at,
    )


@router.get("", response_model=list[HouseOut], summary="房产列表（仅启用）")
def list_houses(
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> list[HouseOut]:
    rows = db.scalars(select(House).where(House.enabled.is_(True)).order_by(House.created_at.desc())).all()
    return [_to_out(h) for h in rows]


@router.get("/all", response_model=list[HouseOut], summary="房产列表（含停用，管理用）")
def list_all_houses(
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> list[HouseOut]:
    rows = db.scalars(select(House).order_by(House.created_at.desc())).all()
    return [_to_out(h) for h in rows]


@router.get("/{house_id}", response_model=HouseOut, summary="房产详情")
def get_house(
    house_id: str,
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> HouseOut:
    h = db.get(House, house_id)
    if not h:
        raise http_not_found("房产")
    return _to_out(h)


@router.post("", response_model=HouseOut, summary="新增房产")
def create_house(
    body: HouseCreate,
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> HouseOut:
    err = validate_house_name(body.name)
    if err:
        raise http_validation(err)
    err = validate_phone(body.landlord_phone)
    if err:
        raise http_validation(err)
    err = validate_id_card(body.landlord_id_card)
    if err:
        raise http_validation(err)
    key = normalize_house_name(body.name)
    exists = db.scalar(select(House.id).where(House.name == key))
    if exists:
        raise http_duplicate("房产名已存在")
    now = utcnow()
    hid = new_id()
    rec = House(
        id=hid,
        name=key,
        landlord_phone=body.landlord_phone.strip(),
        landlord_id_card=body.landlord_id_card.strip() if body.landlord_id_card else None,
        remark=body.remark.strip() if body.remark else None,
        enabled=True,
        version=1,
        fee_items_json=[],
        created_at=now,
        updated_at=now,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_out(rec)


@router.patch("/{house_id}", response_model=HouseOut, summary="修改房产（乐观锁）")
def update_house(
    house_id: str,
    body: HouseUpdate,
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> HouseOut:
    h = db.get(House, house_id)
    if not h:
        raise http_not_found("房产")
    if h.version != body.version:
        raise http_conflict("数据已被修改，请刷新后重试")
    if body.name is not None:
        err = validate_house_name(body.name)
        if err:
            raise http_validation(err)
        new_name = normalize_house_name(body.name)
        existing = db.scalar(select(House.id).where(House.name == new_name))
        if existing and existing != house_id:
            raise http_duplicate("房产名已存在")
        h.name = new_name
    if body.landlord_phone is not None:
        err = validate_phone(body.landlord_phone)
        if err:
            raise http_validation(err)
        h.landlord_phone = body.landlord_phone.strip()
    if body.landlord_id_card is not None:
        err = validate_id_card(body.landlord_id_card)
        if err:
            raise http_validation(err)
        h.landlord_id_card = body.landlord_id_card.strip() if body.landlord_id_card.strip() else None
    if body.remark is not None:
        h.remark = body.remark.strip() if body.remark.strip() else None
    h.version += 1
    h.updated_at = utcnow()
    db.commit()
    db.refresh(h)
    return _to_out(h)


@router.post("/{house_id}/disable", response_model=HouseOut, summary="停用房产")
def disable_house(
    house_id: str,
    version: int = Query(..., description="当前房产 version"),
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> HouseOut:
    h = db.get(House, house_id)
    if not h:
        raise http_not_found("房产")
    if h.version != version:
        raise http_conflict("数据已被修改，请刷新后重试")
    h.enabled = False
    h.version += 1
    h.updated_at = utcnow()
    db.commit()
    db.refresh(h)
    return _to_out(h)


@router.post("/{house_id}/enable", response_model=HouseOut, summary="启用房产")
def enable_house(
    house_id: str,
    version: int = Query(..., description="当前房产 version"),
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> HouseOut:
    h = db.get(House, house_id)
    if not h:
        raise http_not_found("房产")
    if h.version != version:
        raise http_conflict("数据已被修改，请刷新后重试")
    h.enabled = True
    h.version += 1
    h.updated_at = utcnow()
    db.commit()
    db.refresh(h)
    return _to_out(h)


@router.delete("/{house_id}", summary="删除房产")
def delete_house(
    house_id: str,
    _user: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    h = db.get(House, house_id)
    if not h:
        raise http_not_found("房产")
    db.delete(h)
    db.commit()
    return {"message": "已删除"}
