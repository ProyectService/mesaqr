"use client";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useLive } from "@/components/useLive";

/** Refresca el dashboard cuando entra un pedido o una llamada. */
export default function LiveRefresh({ restaurantId }: { restaurantId: string }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLive(restaurantId, ["orders", "waiter_calls"], () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 800);
  });
  return null;
}
