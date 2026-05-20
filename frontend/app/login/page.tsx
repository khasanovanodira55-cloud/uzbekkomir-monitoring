"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/auth";
import { ShieldCheck, Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@uzbekkomir.uz");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-soft to-surface-alt p-4">
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-xl bg-brand text-white">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Uzbekko'mir Monitoring</h1>
            <p className="text-sm text-ink-muted">Tizimga kirish</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input className="input" type="email" required
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Parol</label>
            <input className="input" type="password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div className="text-sm text-danger bg-red-50 rounded-lg p-2">{error}</div>}
          <button type="submit" disabled={loading}
            className="btn-primary w-full disabled:opacity-50">
            {loading ? <Loader2 className="animate-spin" size={18} /> : null}
            Kirish
          </button>
        </form>

        <p className="text-xs text-ink-muted mt-6 text-center">
          Default: admin@uzbekkomir.uz / admin123
        </p>
      </div>
    </div>
  );
}
