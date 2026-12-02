"""Protected catalog administration backed by the public catalog tables."""

from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import ValidationError
from sqlalchemy import delete, func, or_, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import defer
from sqlmodel import Session, select

from ..database import get_session
from ..models.accounts import LayoutItem, utcnow
from ..models.admin_api import (
    CategoryCount, Overview, Page, ProductRead, ProductSort, ProductSummary, ProductWrite,
    SellerOption, SellerRead, SellerSort, SellerWrite,
)
from ..models.catalog import CatalogProduct, CatalogProductImage, CatalogSeller
from ..models.product import Category
from ..models.saved_layout import Dimensions
from ..services.auth import check_origin, require_admin

router = APIRouter(prefix="/admin", tags=["catalog administration"],
                   dependencies=[Depends(check_origin), Depends(require_admin)])

Db = Annotated[Session, Depends(get_session)]
Search = Annotated[str, Query(max_length=120)]
Offset = Annotated[int, Query(ge=0, le=2147483647)]
Limit = Annotated[int, Query(ge=1, le=100)]


def product_query():
    return (select(CatalogProduct, CatalogSeller.name)
            .join(CatalogSeller, CatalogProduct.seller_id == CatalogSeller.seller_id)
            .options(defer(CatalogProduct.style_embedding)))


def product_values(product: CatalogProduct, seller_name: str) -> dict:
    return {**product.model_dump(exclude={"style_embedding", "sort_order"}), "seller_name": seller_name}


def read_product(session: Session, product: CatalogProduct, seller_name: str) -> ProductRead:
    images = session.exec(select(CatalogProductImage.image_url)
                          .where(CatalogProductImage.product_id == product.id)
                          .order_by(CatalogProductImage.sort_order)).all()
    return ProductRead(**product_values(product, seller_name), images=list(images))


def find_product(session: Session, product_id: str, *, lock: bool = False) -> CatalogProduct:
    query = select(CatalogProduct).where(CatalogProduct.id == product_id)
    if lock:
        query = query.with_for_update()
    product = session.exec(query).one_or_none()
    if product is None:
        raise HTTPException(404, "Product not found.")
    return product


def find_seller(session: Session, seller_id: UUID, *, lock: bool = False) -> CatalogSeller:
    query = select(CatalogSeller).where(CatalogSeller.seller_id == seller_id)
    if lock:
        query = query.with_for_update()
    seller = session.exec(query).one_or_none()
    if seller is None:
        raise HTTPException(404, "Seller not found.")
    return seller


def count_seller_products(session: Session, seller_id: UUID) -> int:
    return session.exec(select(func.count()).select_from(CatalogProduct)
                        .where(CatalogProduct.seller_id == seller_id)).one()


def replace_images(session: Session, product_id: str, urls: list[str]) -> None:
    session.exec(delete(CatalogProductImage).where(CatalogProductImage.product_id == product_id))
    session.add_all(CatalogProductImage(product_id=product_id, sort_order=index, image_url=url)
                    for index, url in enumerate(urls))


def commit_product(session: Session, product: CatalogProduct, seller_name: str, urls: list[str]) -> ProductRead:
    try:
        session.flush()
        replace_images(session, product.id, urls)
        result = read_product(session, product, seller_name)
        session.commit()
        return result
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "The catalog changed while saving. Check the selected seller and try again.") from None


@router.get("/overview", response_model=Overview)
def overview(session: Db):
    counts = session.exec(select(CatalogProduct.category, func.count())
                          .group_by(CatalogProduct.category)
                          .order_by(func.count().desc(), CatalogProduct.category)).all()
    total_sellers = session.exec(select(func.count()).select_from(CatalogSeller)).one()
    activity = func.coalesce(CatalogProduct.updated_at, CatalogProduct.created_at)
    recent = session.exec(product_query().where(activity.is_not(None))
                          .order_by(activity.desc(), CatalogProduct.sort_order, CatalogProduct.id).limit(6)).all()
    return Overview(total_products=sum(count for _, count in counts), total_sellers=total_sellers,
                    products_by_category=[CategoryCount(category=category, count=count) for category, count in counts],
                    recent_products=[ProductSummary(**product_values(product, name)) for product, name in recent])


@router.get("/products", response_model=Page[ProductSummary])
def list_products(session: Db, q: Search = "", category: Category | None = None,
                  seller_id: UUID | None = None, sort: ProductSort = "recent",
                  offset: Offset = 0, limit: Limit = 12):
    activity = func.coalesce(CatalogProduct.updated_at, CatalogProduct.created_at)
    order = {
        "recent": activity.desc().nulls_last(),
        "name": func.lower(CatalogProduct.name),
        "price_asc": CatalogProduct.price_pkr,
        "price_desc": CatalogProduct.price_pkr.desc(),
    }
    query = product_query()
    for word in q.split():
        query = query.where(or_(
            CatalogProduct.name.icontains(word, autoescape=True),
            CatalogProduct.description.icontains(word, autoescape=True),
            CatalogProduct.color.icontains(word, autoescape=True),
            CatalogSeller.name.icontains(word, autoescape=True),
        ))
    if category is not None:
        query = query.where(CatalogProduct.category == category)
    if seller_id is not None:
        query = query.where(CatalogProduct.seller_id == seller_id)
    total = session.exec(select(func.count()).select_from(query.with_only_columns(CatalogProduct.id).subquery())).one()
    rows = session.exec(query.order_by(order[sort], CatalogProduct.sort_order, CatalogProduct.id)
                        .offset(offset).limit(limit)).all()
    return Page[ProductSummary](items=[ProductSummary(**product_values(product, name)) for product, name in rows],
                                total=total, offset=offset, limit=limit)


@router.post("/products", response_model=ProductRead, status_code=201)
def create_product(body: ProductWrite, session: Db):
    seller = find_seller(session, body.seller_id)
    last_order = session.exec(select(func.max(CatalogProduct.sort_order))).one()
    now = utcnow()
    product = CatalogProduct(id=uuid4().hex, sort_order=0 if last_order is None else last_order + 1,
                             created_at=now, updated_at=now, **body.model_dump(exclude={"images"}))
    session.add(product)
    return commit_product(session, product, seller.name, body.images)


@router.get("/products/{product_id}", response_model=ProductRead)
def get_product(product_id: str, session: Db):
    row = session.exec(product_query().where(CatalogProduct.id == product_id)).one_or_none()
    if row is None:
        raise HTTPException(404, "Product not found.")
    return read_product(session, *row)


@router.put("/products/{product_id}", response_model=ProductRead)
def update_product(product_id: str, body: ProductWrite, session: Db):
    product = find_product(session, product_id, lock=True)
    seller = find_seller(session, body.seller_id)
    if product.image != body.image:
        # The embedding represents the cover photo and must be recomputed after a replacement.
        product.style_embedding = None
    product.sqlmodel_update(body.model_dump(exclude={"images"}))
    product.updated_at = utcnow()
    return commit_product(session, product, seller.name, body.images)


@router.delete("/products/{product_id}", status_code=204)
def delete_product(product_id: str, session: Db):
    product = find_product(session, product_id, lock=True)
    attached = select(LayoutItem.item_id).where(LayoutItem.product_id == product.id).limit(1)
    if session.exec(attached).first() is not None:
        try:
            dimensions = Dimensions(width_cm=product.width_cm, depth_cm=product.depth_cm, height_cm=product.height_cm)
        except ValidationError:
            raise HTTPException(409, "Correct the dimensions before deleting this product so saved layouts can retain it.") from None
        session.exec(update(LayoutItem).where(LayoutItem.product_id == product.id).values(
            product_id=None, custom_dimensions=dimensions.model_dump(),
            label=func.coalesce(func.nullif(LayoutItem.label, ""), product.name[:120]),
        ))
    session.delete(product)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "The product is still in use. Refresh the catalog and try again.") from None


@router.get("/sellers", response_model=Page[SellerRead])
def list_sellers(session: Db, q: Search = "", sort: SellerSort = "name",
                 offset: Offset = 0, limit: Limit = 12):
    product_count = func.count(CatalogProduct.id)
    query = select(CatalogSeller, product_count)
    for word in q.split():
        query = query.where(or_(
            CatalogSeller.name.icontains(word, autoescape=True),
            CatalogSeller.contact_email.icontains(word, autoescape=True),
            CatalogSeller.contact_phone.icontains(word, autoescape=True),
        ))
    total = session.exec(select(func.count()).select_from(query.with_only_columns(CatalogSeller.seller_id).subquery())).one()
    name = func.lower(CatalogSeller.name)
    orders = {"name": (name,), "name_desc": (name.desc(),), "products": (product_count.desc(), name)}
    rows = session.exec(query.outerjoin(CatalogProduct, CatalogProduct.seller_id == CatalogSeller.seller_id)
                        .group_by(CatalogSeller.seller_id)
                        .order_by(*orders[sort], CatalogSeller.seller_id).offset(offset).limit(limit)).all()
    return Page[SellerRead](items=[SellerRead(**seller.model_dump(), product_count=count) for seller, count in rows],
                           total=total, offset=offset, limit=limit)


@router.get("/sellers/options", response_model=list[SellerOption])
def seller_options(session: Db):
    rows = session.exec(select(CatalogSeller.seller_id, CatalogSeller.name)
                        .order_by(func.lower(CatalogSeller.name), CatalogSeller.seller_id)).all()
    return [SellerOption(seller_id=seller_id, name=name) for seller_id, name in rows]


@router.post("/sellers", response_model=SellerRead, status_code=201)
def create_seller(body: SellerWrite, session: Db):
    seller = CatalogSeller(**body.model_dump())
    session.add(seller)
    result = SellerRead(**seller.model_dump(), product_count=0)
    session.commit()
    return result


@router.get("/sellers/{seller_id}", response_model=SellerRead)
def get_seller(seller_id: UUID, session: Db):
    seller = find_seller(session, seller_id)
    return SellerRead(**seller.model_dump(), product_count=count_seller_products(session, seller_id))


@router.put("/sellers/{seller_id}", response_model=SellerRead)
def update_seller(seller_id: UUID, body: SellerWrite, session: Db):
    seller = find_seller(session, seller_id, lock=True)
    seller.sqlmodel_update(body.model_dump())
    result = SellerRead(**seller.model_dump(), product_count=count_seller_products(session, seller_id))
    session.commit()
    return result


@router.delete("/sellers/{seller_id}", status_code=204)
def delete_seller(seller_id: UUID, session: Db):
    seller = find_seller(session, seller_id, lock=True)
    message = "This seller has associated products. Reassign or delete those products first."
    if count_seller_products(session, seller_id):
        raise HTTPException(409, message)
    session.delete(seller)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, message) from None
    