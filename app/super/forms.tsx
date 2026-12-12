"use client";
import { useActionState, useTransition } from "react";
import { createRestaurant, setRestaurantActive } from "./actions";

export function NewRestaurantForm() {
  const [state, action, pending] = useActionState(createRestaurant, null);
  return (
    <form action={action} className="mt-3 space-y-3" key={state?.ok}>
      <div><label className="label">Nombre del restaurante</label><input name="name" required className="input" /></div>
      <div><label className="label">Teléfono</label><input name="phone" className="input" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Mesas iniciales</label><input name="tables" type="number" min={0} max={100} defaultValue={10} className="input" /></div>
        <div>
          <label className="label">Plan</label>
          <select name="plan" className="input"><option value="basico">Básico</option><option value="pro">Pro</option></select>
        </div>
      </div>
      <hr className="border-slate-100" />
      <p className="text-sm font-semibold">Usuario del dueño</p>
      <div><label className="label">Nombre</label><input name="owner_name" className="input" /></div>
      <div><label className="label">Correo</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Contraseña</label><input name="password" type="text" required minLength={6} className="input" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Creando…" : "Crear restaurante"}</button>
    </form>
  );
}

export function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => {
      if (!active || confirm("¿Suspender este restaurante? Sus QR dejarán de funcionar.")) start(() => setRestaurantActive(id, !active));
    }} className={`text-xs font-semibold ${active ? "text-red-600" : "text-green-700"}`}>
      {active ? "Suspender" : "Reactivar"}
    </button>
  );
}
