import { useEffect, useRef } from "react";

function newLayerId(key: string) {
  const suffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${key}:${suffix}`;
}

/**
 * Treat an in-page overlay/detail view as a history entry. Browser Back closes
 * the layer instead of leaving the route; closing the layer through its own UI
 * removes the temporary entry again. The layer is intentionally not added to
 * the URL.
 *
 * Use one instance per page. Open/close cycles remove their own entry, so Back
 * remains predictable after switching between list and detail views.
 */
export function useHistoryLayer(open: boolean, onBack: () => void, key: string) {
  const onBackRef = useRef(onBack);
  const layerIdRef = useRef<string | null>(null);

  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const markerKey = `__englavoxHistoryLayer:${key}`;

    if (!open) {
      const layerId = layerIdRef.current;
      if (!layerId) return;
      layerIdRef.current = null;
      const current = window.history.state as Record<string, unknown> | null;
      if (current?.[markerKey] === layerId) {
        window.history.back();
      }
      return;
    }

    let layerId = layerIdRef.current;
    if (!layerId) {
      layerId = newLayerId(key);
      layerIdRef.current = layerId;
      const previous = (window.history.state ?? {}) as Record<string, unknown>;
      window.history.pushState(
        { ...previous, [markerKey]: layerId },
        "",
        window.location.href
      );
    }

    const handlePopState = (event: PopStateEvent) => {
      if (layerIdRef.current !== layerId) return;
      const next = event.state as Record<string, unknown> | null;
      if (next?.[markerKey] === layerId) return;
      layerIdRef.current = null;
      onBackRef.current();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [key, open]);
}
