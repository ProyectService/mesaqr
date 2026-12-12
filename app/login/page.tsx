"use client";
import { useActionState } from "react";
import Link from "next/link";
import { login } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <main className="flex min-h-screen items-center justify-center p-5">
      <form action={action} className="card w-full max-w-sm space-y-4">
        <Link href="/" className="block text-center text-3xl font-black text-brand-600">MesaQR</Link>
        <p className="text-center text-slate-600">Entra a tu panel</p>
        <div>
          <label className="label">Correo</label>
          <input name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label">Contraseña</label>
          <input name="password" type="password" required className="input" autoComplete="current-password" />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
