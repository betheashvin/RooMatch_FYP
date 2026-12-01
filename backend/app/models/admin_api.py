"""Admin catalog requests and paginated responses."""

from datetime import datetime, timezone
from typing import Annotated, Generic, Literal, TypeVar
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, JsonValue, field_validator

from .account_api import EmailRequest
from .product import Category, Seller

ProductSort = Literal["recent", "name", "price_asc", "price_desc"]
SellerSort = Literal["name", "name_desc", "products"]
MediaUrl = Annotated[str, Field(min_length=1, max_length=2048)]
StyleTag = Annotated[str, Field(min_length=1, max_length=80)]
AttributeName = Annotated[str, Field(min_length=1, max_length=80)]
AttributeValue = Annotated[str, Field(min_length=1, max_length=300)]
Dimension = Annotated[float, Field(gt=0, le=2000, allow_inf_nan=False)]


def validate_url(value: str | None, *, local: bool = False, glb: bool = False) -> str | None:
    if not value:
        return None
    try:
        parsed = urlsplit(value)
        valid_port = parsed.port is None or parsed.port > 0
        external = (parsed.scheme in {"http", "https"} and parsed.hostname
                    and parsed.username is None and valid_port)
        local_path = local and value.startswith("/") and not value.startswith("//")
    except ValueError:
        external = local_path = False
    if any(char.isspace() or ord(char) < 32 for char in value) or "\\" in value or not (external or local_path):
        raise ValueError("Enter an HTTP(S) URL or a path starting with /." if local else "Enter an HTTP(S) URL.")
    if glb and not parsed.path.lower().endswith(".glb"):
        raise ValueError("Enter a URL or path to a .glb model.")
    return value


class ProductWrite(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=5000)
    category: Category
    price_pkr: int = Field(ge=0, le=2147483647, strict=True)
    width_cm: Dimension
    depth_cm: Dimension
    height_cm: Dimension
    color: str | None = Field(default=None, max_length=128)
    style_tags: list[StyleTag] = Field(default_factory=list, max_length=32)
    attributes: dict[AttributeName, AttributeValue] = Field(default_factory=dict, max_length=32)
    image: str | None = Field(default=None, max_length=2048)
    images: list[MediaUrl] = Field(default_factory=list, max_length=20)
    glb_url: str | None = Field(default=None, max_length=2048)
    listing_url: str | None = Field(default=None, max_length=2048)
    seller_id: UUID

    @field_validator("image")
    @classmethod
    def cover_url(cls, value: str | None) -> str | None:
        return validate_url(value, local=True)

    @field_validator("images")
    @classmethod
    def gallery_urls(cls, values: list[str]) -> list[str]:
        for value in values:
            validate_url(value, local=True)
        return list(dict.fromkeys(values))

    @field_validator("glb_url")
    @classmethod
    def model_url(cls, value: str | None) -> str | None:
        return validate_url(value, local=True, glb=True)

    @field_validator("listing_url")
    @classmethod
    def external_url(cls, value: str | None) -> str | None:
        return validate_url(value)


class SellerWrite(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=64)
    contact_email: str | None = Field(default=None, max_length=254)
    website_url: str | None = Field(default=None, max_length=2048)
    seller_location: dict[str, JsonValue] | None = Field(default=None, max_length=32)

    @field_validator("contact_email")
    @classmethod
    def email(cls, value: str | None) -> str | None:
        return EmailRequest(email=value).email if value else None

    @field_validator("website_url")
    @classmethod
    def website(cls, value: str | None) -> str | None:
        return validate_url(value)


class ProductSummary(BaseModel):
    id: str
    name: str
    category: Category
    price_pkr: int
    image: str | None
    glb_url: str | None
    created_at: datetime | None
    updated_at: datetime | None
    seller_id: UUID
    seller_name: str

    @field_validator("created_at", "updated_at")
    @classmethod
    def timestamp_with_timezone(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value


class ProductRead(ProductSummary):
    description: str | None
    width_cm: float
    depth_cm: float
    height_cm: float
    color: str | None
    style_tags: list[str]
    attributes: dict[str, str]
    images: list[str]
    listing_url: str | None


class SellerRead(Seller):
    product_count: int


class SellerOption(BaseModel):
    seller_id: UUID
    name: str


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    offset: int
    limit: int


class CategoryCount(BaseModel):
    category: Category
    count: int


class Overview(BaseModel):
    total_products: int
    total_sellers: int
    products_by_category: list[CategoryCount]
    recent_products: list[ProductSummary]
