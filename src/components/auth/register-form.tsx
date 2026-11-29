"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { register, type RegisterState } from "@/lib/auth-actions";

const initialState: RegisterState = { error: null, ok: false };

function SubmitButton() {
  // useFormStatus va chiamato in un figlio del form: così il pulsante resta
  // disabilitato per tutta la richiesta e non si possono inviare doppi submit.
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full py-2 px-4 rounded-md bg-red-600 text-white font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
    >
      {pending ? "Registrazione…" : "Registrati"}
    </button>
  );
}

export function RegisterForm() {
  const [state, formAction] = useActionState(register, initialState);
  const router = useRouter();

  React.useEffect(() => {
    if (state.ok) {
      router.push("/login?registered=1");
    }
  }, [state.ok, router]);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="register-name" className="text-sm font-medium text-white">Nome</label>
        <input
          id="register-name"
          name="name"
          type="text"
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          placeholder="Il tuo nome"
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="register-email" className="text-sm font-medium text-white">Email</label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          placeholder="nome.utente@example.com"
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="register-password" className="text-sm font-medium text-white">Password</label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          placeholder="Almeno 8 caratteri"
          required
          minLength={8}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="register-confirm" className="text-sm font-medium text-white">Conferma Password</label>
        <input
          id="register-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          placeholder="Ripeti la password"
          required
        />
      </div>

      {state.error && (
        <div role="alert" className="text-sm text-red-400">
          {state.error}
        </div>
      )}

      <SubmitButton />

      <p className="text-xs text-white/60">
        Hai già un account?{" "}
        <a href="/login" className="text-red-400 hover:text-red-300 underline">
          Accedi
        </a>
      </p>
    </form>
  );
}