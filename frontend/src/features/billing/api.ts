import { apiFetch } from "@/shared/api/client";
import type {
  OrderResponse,
  OrderStatus,
  PackageInfo,
  PaymentHistoryItem,
} from "@/shared/types";

export function createOrder(packageCode: string) {
  return apiFetch<OrderResponse>(
    `/api/v1/payments/create-order?package_code=${encodeURIComponent(packageCode)}`,
    { method: "POST" }
  );
}

export function getOrderStatus(orderCode: string | number) {
  return apiFetch<OrderStatus>(`/api/v1/payments/orders/${orderCode}/status`);
}

export function getPackages() {
  return apiFetch<PackageInfo[]>("/api/v1/payments/packages");
}

export function getPaymentHistory() {
  return apiFetch<PaymentHistoryItem[]>("/api/v1/payments/history");
}
