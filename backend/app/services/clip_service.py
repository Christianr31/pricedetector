import asyncio
import io
import logging
from typing import Any

from PIL import Image

logger = logging.getLogger(__name__)


class ClipService:
    """Local CLIP wrapper that falls back to generic labels if the model is unavailable."""

    def __init__(self) -> None:
        self._model: Any | None = None
        self._processor: Any | None = None

    async def detect_product_name(self, image_bytes: bytes) -> str:
        return await asyncio.to_thread(self._detect_product_name_sync, image_bytes)

    def _detect_product_name_sync(self, image_bytes: bytes) -> str:
        candidate_labels = [
            "wireless headphones",
            "smartphone",
            "coffee mug",
            "backpack",
            "running shoes",
            "water bottle",
            "lamp",
            "desk chair",
            "keyboard",
            "basketball",
            "toothbrush",
            "t-shirt",
            "camera",
            "book",
            "sneakers",
            "laptop",
            "monitor",
            "headphones",
            "stapler",
            "chair",
        ]

        try:
            from transformers import CLIPModel, CLIPProcessor

            if self._model is None or self._processor is None:
                self._processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
                self._model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")

            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            inputs = self._processor(
                text=candidate_labels,
                images=image,
                return_tensors="pt",
                padding=True,
            )
            with self._model.eval():
                outputs = self._model(**inputs)
                logits = outputs.logits_per_image
                probabilities = logits.softmax(dim=-1)
                best_index = int(probabilities.argmax().item())
                return candidate_labels[best_index].strip()
        except Exception as exc:  # pragma: no cover - a runtime fallback for local environments
            logger.warning("CLIP model unavailable; using generic fallback label. Error: %s", exc)

        return "general product"


clip_service = ClipService()
