import { apiFetch } from "@/shared/api/client";
import type { DiscountInfo } from "@/shared/types";

export function getDiscounts() {
  return apiFetch<DiscountInfo[]>("/api/v1/admin/discounts");
}

export function createDiscount(body: Record<string, unknown>) {
  return apiFetch<DiscountInfo>("/api/v1/admin/discounts", {
    method: "POST",
    body,
  });
}

export function updateDiscount(id: string, body: Record<string, unknown>) {
  return apiFetch<DiscountInfo>(`/api/v1/admin/discounts/${id}`, {
    method: "PUT",
    body,
  });
}

export function toggleDiscount(id: string, enabled: boolean) {
  return apiFetch<DiscountInfo>(
    `/api/v1/admin/discounts/${id}/toggle?enabled=${enabled}`,
    { method: "POST" }
  );
}

export function deleteDiscount(id: string) {
  return apiFetch<void>(`/api/v1/admin/discounts/${id}`, { method: "DELETE" });
}
