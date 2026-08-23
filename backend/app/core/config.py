from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    app_name: str = "Price Detector API"
    app_version: str = "0.1.0"
    allowed_origins: list[str] = field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )
    retailer_priority: list[str] = field(
        default_factory=lambda: [
            "Amazon",
            "Walmart",
            "Target",
            "Best Buy",
            "eBay",
        ]
    )


settings = Settings()
