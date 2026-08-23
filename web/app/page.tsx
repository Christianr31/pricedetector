"use client";

import { ChangeEvent, DragEvent, useMemo, useRef, useState } from "react";

type SortMode = "lowest" | "highest" | "range";

type ProductResult = {
  store: string;
  price: number;
  url: string;
  image?: string | null;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function Home() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [results, setResults] = useState<ProductResult[]>([]);
  const [detectedObject, setDetectedObject] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("lowest");
  const [minPrice, setMinPrice] = useState("0");
  const [maxPrice, setMaxPrice] = useState("200");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImageSelection = (file?: File | null) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedImage(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  };

  const resetImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedImage(null);
    setPreviewUrl(null);
    setResults([]);
    setDetectedObject(null);
    setError(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (!selectedImage) {
      setError("Please select an image first.");
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", selectedImage);
    formData.append("sort_by", sortMode);

    if (sortMode === "range") {
      formData.append("min_price", String(Number(minPrice || 0)));
      formData.append("max_price", String(Number(maxPrice || 0)));
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/products/search`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("The backend could not process the image.");
      }

      const payload = await response.json();
      setDetectedObject(payload.detected_object ?? "general product");
      setResults(payload.results ?? []);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while searching for prices.",
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredResults = useMemo(() => {
    const nextResults = [...results];

    if (sortMode === "lowest") {
      return nextResults.sort((a, b) => a.price - b.price);
    }

    if (sortMode === "highest") {
      return nextResults.sort((a, b) => b.price - a.price);
    }

    const min = Number(minPrice || 0);
    const max = Number(maxPrice || Number.MAX_SAFE_INTEGER);
    return nextResults.filter((item) => item.price >= min && item.price <= max);
  }, [results, sortMode, minPrice, maxPrice]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    handleImageSelection(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    handleImageSelection(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-emerald-700">
              Price Detector
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Compare the cheapest prices instantly
            </h1>
          </div>
          <div className="rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-700 shadow-sm">
            Free local search
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`rounded-2xl border-2 border-dashed p-5 transition ${
                isDragging
                  ? "border-emerald-500 bg-emerald-50"
                  : "border-slate-300 bg-slate-50"
              }`}
            >
              {previewUrl ? (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <img
                      src={previewUrl}
                      alt="Selected product preview"
                      className="h-72 w-full object-cover"
                    />
                  </div>
                  <div className="flex justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
                    >
                      Replace image
                    </button>
                    <button
                      type="button"
                      onClick={resetImage}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-72 flex-col items-center justify-center text-center">
                  <div className="mb-4 rounded-full bg-emerald-100 p-3 text-emerald-700">
                    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
                      <path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-semibold">Upload a product photo</h2>
                  <p className="mt-2 max-w-xs text-sm text-slate-500">
                    Drag and drop an image here or browse your files.
                  </p>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="mt-5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                  >
                    Select from files
                  </button>
                </div>
              )}

              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!selectedImage || loading}
              className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-3 font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {loading ? "Searching prices…" : "Find cheapest options"}
            </button>

            {error && (
              <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-slate-500">Detected item</p>
                <h2 className="text-xl font-semibold">
                  {detectedObject ? detectedObject : "No item detected yet"}
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: "lowest", label: "Lowest first" },
                  { id: "highest", label: "Highest first" },
                  { id: "range", label: "Price range" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSortMode(option.id as SortMode)}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                      sortMode === option.id
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                        : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {sortMode === "range" && (
              <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                <label className="text-sm text-slate-600">
                  Min price
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none ring-0 focus:border-emerald-500"
                  />
                </label>
                <label className="text-sm text-slate-600">
                  Max price
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none ring-0 focus:border-emerald-500"
                  />
                </label>
              </div>
            )}

            <div className="mt-6">
              {filteredResults.length === 0 ? (
                <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center text-slate-500">
                  {loading
                    ? "Checking top retailers for the best prices…"
                    : "Upload an image and run a search to compare retailer prices."}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredResults.map((product) => (
                    <article
                      key={`${product.store}-${product.url}`}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm"
                    >
                      <div className="h-40 bg-white">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.store}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">
                            No image available
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                            {product.store}
                          </span>
                          <span className="text-xl font-bold text-slate-900">
                            ${product.price.toFixed(2)}
                          </span>
                        </div>

                        <a
                          href={product.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-emerald-500"
                        >
                          View offer
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
