export function money(n: number | string, currency = "USD") {
  return new Intl.NumberFormat("es-SV", { style: "currency", currency }).format(Number(n));
}

export const STATUS_LABEL: Record<string, string> = {
  nuevo: "Nuevo",
  preparando: "En preparación",
  listo: "Listo para servir",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export const STATUS_COLOR: Record<string, string> = {
  nuevo: "bg-red-100 text-red-800",
  preparando: "bg-amber-100 text-amber-800",
  listo: "bg-green-100 text-green-800",
  entregado: "bg-slate-100 text-slate-700",
  cancelado: "bg-slate-100 text-slate-400 line-through",
};

export const CALL_LABEL: Record<string, string> = {
  mesero: "Llama al mesero",
  cuenta: "Pide la cuenta",
  tomar_pedido: "Quiere que le tomen el pedido",
};

export function minutesAgo(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  return `hace ${Math.floor(m / 60)} h ${m % 60} min`;
}

export function beep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [0, 0.25].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.3, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  } catch {}
}
