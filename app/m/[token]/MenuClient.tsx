"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { money, STATUS_LABEL, STATUS_COLOR } from "@/lib/format";

export type MenuItem = {
  id: string; category_id: string | null; name: string; description: string;
  price: number; image_url: string | null; available: boolean;
};
export type MenuData = {
  restaurant: { name: string; currency: string; logo_url: string | null };
  table: { name: string };
  categories: { id: string; name: string }[];
  items: MenuItem[];
};
type TableOrder = { id: string; number: number; status: string; total: number; items: { name: string; quantity: number }[] };
type CartLine = { qty: number; notes: string };

export default function MenuClient({ token, data, byWaiter = false }: { token: string; data: MenuData; byWaiter?: boolean }) {
  const supabase = supabaseBrowser();
  const cur = data.restaurant.currency;
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [activeCat, setActiveCat] = useState<string>("todas");
  const [showCart, setShowCart] = useState(false);
  const [notes, setNotes] = useState("");
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [orders, setOrders] = useState<TableOrder[]>([]);

  const itemsById = useMemo(() => Object.fromEntries(data.items.map((i) => [i.id, i])), [data.items]);
  const lines = Object.entries(cart).filter(([, l]) => l.qty > 0);
  const count = lines.reduce((s, [, l]) => s + l.qty, 0);
  const total = lines.reduce((s, [id, l]) => s + Number(itemsById[id]?.price ?? 0) * l.qty, 0);

  const loadOrders = useCallback(async () => {
    const { data: o } = await supabase.rpc("get_table_orders", { p_token: token });
    if (o) setOrders(o as TableOrder[]);
  }, [supabase, token]);

  useEffect(() => {
    loadOrders();
    const t = setInterval(loadOrders, 8000);
    return () => clearInterval(t);
  }, [loadOrders]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function add(id: string, delta: number) {
    setCart((c) => {
      const qty = Math.max(0, Math.min(50, (c[id]?.qty ?? 0) + delta));
      return { ...c, [id]: { qty, notes: c[id]?.notes ?? "" } };
    });
  }

  async function sendOrder() {
    setSending(true);
    const { data: res, error } = await supabase.rpc("place_order", {
      p_token: token,
      p_items: lines.map(([id, l]) => ({ id, qty: l.qty, notes: l.notes })),
      p_notes: notes,
      p_customer_name: name,
      p_source: byWaiter ? "mesero" : "cliente",
    });
    setSending(false);
    if (error) return flash(error.message || "No se pudo enviar el pedido");
    setCart({});
    setNotes("");
    setShowCart(false);
    flash(`¡Pedido #${(res as { number: number }).number} enviado a cocina!`);
    loadOrders();
  }

  async function call(type: "mesero" | "cuenta" | "tomar_pedido") {
    const { error } = await supabase.rpc("call_waiter", { p_token: token, p_type: type });
    if (error) return flash("No se pudo avisar, intenta de nuevo");
    flash(type === "cuenta" ? "Le avisamos al mesero que quieres la cuenta" : "El mesero viene en camino");
  }

  const cats = data.categories.filter((c) => data.items.some((i) => i.category_id === c.id));
  const visible = (catId: string | null) => data.items.filter((i) => i.category_id === catId);
  const sections = activeCat === "todas" ? cats : cats.filter((c) => c.id === activeCat);
  const uncategorized = visible(null);
  const active = orders.filter((o) => o.status !== "entregado" && o.status !== "cancelado");

  return (
    <main className="mx-auto min-h-screen max-w-2xl pb-32">
      <header className="sticky top-0 z-10 bg-white/95 px-4 pb-2 pt-4 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black">{data.restaurant.name}</h1>
            <p className="text-sm text-slate-500">{data.table.name}</p>
          </div>
          <button onClick={() => call("mesero")} className="btn-secondary text-sm">🙋 Mesero</button>
        </div>
        <nav className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: "todas", name: "Todo" }, ...cats].map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${
                activeCat === c.id ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {c.name}
            </button>
          ))}
        </nav>
      </header>

      {byWaiter && (
        <div className="mx-4 mt-4 rounded-xl bg-blue-50 p-3 text-sm font-medium text-blue-800">Modo mesero: estás tomando el pedido de {data.table.name}.</div>
      )}

      {!byWaiter && <section className="mx-4 mt-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
        <p className="font-semibold">¿Cómo quieres pedir?</p>
        <p className="text-sm text-slate-600">Elige tus platos aquí y envíalos a cocina, o si prefieres, el mesero llega a tomarte la orden.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => call("tomar_pedido")} className="btn-secondary text-sm">📝 Que el mesero me tome el pedido</button>
          <button onClick={() => call("cuenta")} className="btn-secondary text-sm">🧾 Pedir la cuenta</button>
        </div>
      </section>}

      {active.length > 0 && (
        <section className="mx-4 mt-4 space-y-2">
          <h2 className="font-bold">Tus pedidos</h2>
          {active.map((o) => (
            <div key={o.id} className="card flex items-center justify-between p-3">
              <div>
                <p className="font-semibold">Pedido #{o.number}</p>
                <p className="text-sm text-slate-500">{o.items?.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
            </div>
          ))}
        </section>
      )}

      {[...sections.map((c) => ({ id: c.id, name: c.name, items: visible(c.id) })),
        ...(activeCat === "todas" && uncategorized.length ? [{ id: "otros", name: "Otros", items: uncategorized }] : [])
      ].map((sec) => (
        <section key={sec.id} className="mt-6 px-4">
          <h2 className="mb-2 text-lg font-bold">{sec.name}</h2>
          <div className="space-y-3">
            {sec.items.map((item) => {
              const qty = cart[item.id]?.qty ?? 0;
              return (
                <div key={item.id} className={`card flex gap-3 p-3 ${item.available ? "" : "opacity-50"}`}>
                  {item.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image_url} alt={item.name} className="h-20 w-20 flex-none rounded-xl object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.name}</p>
                    {item.description && <p className="text-sm text-slate-500">{item.description}</p>}
                    <p className="mt-1 font-bold text-brand-700">{money(item.price, cur)}</p>
                  </div>
                  <div className="flex flex-none items-center">
                    {!item.available ? (
                      <span className="text-sm font-semibold text-slate-500">Agotado</span>
                    ) : qty === 0 ? (
                      <button onClick={() => add(item.id, 1)} className="btn-primary px-3 py-2 text-sm">Agregar</button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button onClick={() => add(item.id, -1)} className="h-9 w-9 rounded-full bg-slate-100 text-lg font-bold">−</button>
                        <span className="w-5 text-center font-bold">{qty}</span>
                        <button onClick={() => add(item.id, 1)} className="h-9 w-9 rounded-full bg-brand-600 text-lg font-bold text-white">+</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {count > 0 && !showCart && (
        <div className="fixed inset-x-0 bottom-0 p-4">
          <button onClick={() => setShowCart(true)} className="btn-primary mx-auto flex w-full max-w-2xl justify-between py-4 text-lg shadow-lg">
            <span>Ver pedido ({count})</span>
            <span>{money(total, cur)}</span>
          </button>
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40" onClick={() => setShowCart(false)}>
          <div className="mx-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Tu pedido · {data.table.name}</h2>
              <button onClick={() => setShowCart(false)} className="text-2xl text-slate-400">×</button>
            </div>
            <div className="mt-4 space-y-3">
              {lines.map(([id, l]) => (
                <div key={id} className="border-b border-slate-100 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button onClick={() => add(id, -1)} className="h-8 w-8 rounded-full bg-slate-100 font-bold">−</button>
                      <span className="w-5 text-center font-bold">{l.qty}</span>
                      <button onClick={() => add(id, 1)} className="h-8 w-8 rounded-full bg-slate-100 font-bold">+</button>
                      <span className="ml-1 font-medium">{itemsById[id]?.name}</span>
                    </div>
                    <span className="font-semibold">{money(Number(itemsById[id]?.price) * l.qty, cur)}</span>
                  </div>
                  <input
                    placeholder="Nota (ej. sin cebolla)"
                    value={l.notes}
                    onChange={(e) => setCart((c) => ({ ...c, [id]: { ...c[id], notes: e.target.value } }))}
                    className="input mt-2 py-1.5 text-sm"
                    maxLength={200}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              <input placeholder="Tu nombre (opcional)" value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={80} />
              <textarea placeholder="Comentarios para la cocina (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="input" rows={2} maxLength={500} />
            </div>
            <div className="mt-4 flex items-center justify-between text-lg font-bold">
              <span>Total</span>
              <span>{money(total, cur)}</span>
            </div>
            <button disabled={sending || count === 0} onClick={sendOrder} className="btn-primary mt-4 w-full py-4 text-lg">
              {sending ? "Enviando…" : "Enviar pedido a cocina"}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-0 top-4 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white shadow-lg">{toast}</div>
        </div>
      )}
    </main>
  );
}
