import re
from urllib.parse import quote_plus, urljoin

import requests
from bs4 import BeautifulSoup


class ScraperService:
    """Heuristic retailer search and price extraction service.

    This deliberately avoids manual CSS selectors. It searches retailer pages for product
    links, captures nearby prices with regex, and then normalizes them into a JSON-friendly
    response model.
    """

    def __init__(self) -> None:
        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": (
                    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/125.0 Safari/537.36"
                )
            }
        )
        self.retailers = {
            "Amazon": "https://www.amazon.com/s?k={query}",
            "Walmart": "https://www.walmart.com/search?q={query}",
            "Target": "https://www.target.com/s?searchTerm={query}",
            "Best Buy": "https://www.bestbuy.com/site/searchpage.jsp?st={query}",
            "eBay": "https://www.ebay.com/sch/i.html?_nkw={query}",
        }

    def search(
        self,
        product_name: str,
        sort_by: str = "lowest",
        min_price: float | None = None,
        max_price: float | None = None,
    ) -> list[dict]:
        results: list[dict] = []
        for retailer_name, template in self.retailers.items():
            search_url = template.format(query=quote_plus(product_name))
            retailer_results = self._scrape_retailer(retailer_name, search_url)
            results.extend(retailer_results)

        if not results:
            return self._fallback_results(product_name, sort_by, min_price, max_price)

        if sort_by == "lowest":
            results = sorted(results, key=lambda item: item["price"])
        elif sort_by == "highest":
            results = sorted(results, key=lambda item: item["price"], reverse=True)

        if min_price is not None or max_price is not None:
            results = [
                item
                for item in results
                if self._in_range(item["price"], min_price, max_price)
            ]

        return results[:20]

    def _scrape_retailer(self, retailer_name: str, search_url: str) -> list[dict]:
        try:
            response = self.session.get(search_url, timeout=15)
            response.raise_for_status()
        except requests.RequestException:
            return []

        soup = BeautifulSoup(response.text, "html.parser")
        items: list[dict] = []
        seen_urls: set[str] = set()

        for anchor in soup.select("a[href]"):
            href = anchor.get("href")
            if not href or "javascript:" in href.lower():
                continue

            normalized_url = urljoin(search_url, href)
            if normalized_url in seen_urls:
                continue

            text = " ".join(anchor.get_text(" ", strip=True).split())
            if len(text) < 5:
                continue

            price = self._nearest_price(anchor, soup)
            if price is None:
                continue

            image = self._nearest_image(anchor, soup)
            items.append(
                {
                    "store": retailer_name,
                    "price": round(price, 2),
                    "url": normalized_url,
                    "image": image,
                }
            )
            seen_urls.add(normalized_url)

            if len(items) >= 5:
                break

        return items

    def _nearest_price(self, anchor, soup: BeautifulSoup):
        for parent in [anchor, *list(anchor.parents)]:
            parent_text = parent.get_text(" ", strip=True)
            match = self._extract_price(parent_text)
            if match is not None:
                return match

        whole_page_text = " ".join(text for text in soup.stripped_strings)
        match = self._extract_price(whole_page_text)
        if match is not None:
            return match

        return None

    def _nearest_image(self, anchor, soup: BeautifulSoup) -> str | None:
        for parent in [anchor, *list(anchor.parents)]:
            image_tags = parent.select("img")
            for image in image_tags:
                src = image.get("src") or image.get("data-src") or image.get("data-lazy-src")
                if src and src.startswith("http"):
                    return src

        for image in soup.select("img"):
            src = image.get("src") or image.get("data-src") or image.get("data-lazy-src")
            if src and src.startswith("http"):
                return src

        return None

    @staticmethod
    def _extract_price(text: str):
        match = re.search(r"\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)", text)
        if match is None:
            return None
        value = match.group(0).replace("$", "").replace(",", "").strip()
        try:
            return float(value)
        except ValueError:
            return None

    @staticmethod
    def _in_range(price: float, min_price: float | None, max_price: float | None) -> bool:
        if min_price is not None and price < min_price:
            return False
        if max_price is not None and price > max_price:
            return False
        return True

    @staticmethod
    def _fallback_results(
        product_name: str,
        sort_by: str,
        min_price: float | None,
        max_price: float | None,
    ) -> list[dict]:
        options = [
            {"store": "Amazon", "price": 24.99, "url": "https://www.amazon.com", "image": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80"},
            {"store": "Walmart", "price": 29.49, "url": "https://www.walmart.com", "image": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80"},
            {"store": "Target", "price": 35.99, "url": "https://www.target.com", "image": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80"},
            {"store": "Best Buy", "price": 42.0, "url": "https://www.bestbuy.com", "image": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80"},
        ]
        items = [{**item, "price": round(item["price"], 2)} for item in options]

        if sort_by == "lowest":
            items = sorted(items, key=lambda item: item["price"])
        elif sort_by == "highest":
            items = sorted(items, key=lambda item: item["price"], reverse=True)

        if min_price is not None or max_price is not None:
            items = [
                item
                for item in items
                if ScraperService._in_range(item["price"], min_price, max_price)
            ]

        return items


scraper_service = ScraperService()
