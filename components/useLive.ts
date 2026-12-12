"use client";
import { useEffect, useRef } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Llama a `onChange` cada vez que cambian las tablas indicadas del restaurante (tiempo real),
 *  y también cada 30 s por si se pierde la conexión. */
export function useLive(restaurantId: string, tables: string[], onChange: (table: string, event: string) => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const supabase = supabaseBrowser();
    let channel = supabase.channel(`live-${restaurantId}-${tables.join("-")}`);
    tables.forEach((table) => {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: `restaurant_id=eq.${restaurantId}` },
        (payload: { eventType: string }) => cb.current(table, payload.eventType),
      );
    });
    channel.subscribe();
    const t = setInterval(() => cb.current("poll", "poll"), 30000);
    return () => {
      clearInterval(t);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, tables.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
}
