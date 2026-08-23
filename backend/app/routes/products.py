import asyncio
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from backend.app.models.product import ProductResult, ProductSearchResponse
from backend.app.services.clip_service import clip_service
from backend.app.services.scraper_service import scraper_service

router = APIRouter(prefix="/api/v1/products", tags=["products"])
SortMode = Literal["lowest", "highest", "range"]


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/search", response_model=ProductSearchResponse)
async def search_products(
    file: UploadFile = File(..., description="Image of the product to detect."),
    sort_by: SortMode = Form("lowest"),
    min_price: float | None = Form(default=None),
    max_price: float | None = Form(default=None),
) -> ProductSearchResponse:
    if sort_by == "range" and (min_price is None or max_price is None):
        raise HTTPException(
            status_code=400,
            detail="min_price and max_price are required when sort_by is 'range'.",
        )

    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=400,
            detail="min_price must be less than or equal to max_price.",
        )

    image_bytes = await file.read()
    detected_object = await clip_service.detect_product_name(image_bytes)
    raw_results = await asyncio.to_thread(
        scraper_service.search,
        detected_object,
        sort_by=sort_by,
        min_price=min_price,
        max_price=max_price,
    )

    return ProductSearchResponse(
        detected_object=detected_object,
        total_results=len(raw_results),
        results=[ProductResult(**item) for item in raw_results],
    )
