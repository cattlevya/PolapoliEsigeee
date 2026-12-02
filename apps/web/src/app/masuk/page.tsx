"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowLeft, LogIn } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AlertBanner } from "@/components/ui/StatesAndBanners";

function MasukFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const infoPesan =
    searchParams.get("pesan") === "hanya_bpbd"
      ? "Halaman Command Center BPBD hanya dapat diakses oleh akun dengan peran BPBD."
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const nextParam = searchParams.get("next");
      if (nextParam && nextParam.startsWith("/")) {
        router.push(nextParam);
      } else if (user.peran === "bpbd") {
        router.push("/bpbd");
      } else {
        router.push("/pic");
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal terhubung ke server autentikasi.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--paper)] p-4 text-[var(--ink)]">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>

        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-float)]">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 64 64" className="h-11 w-11 shrink-0" aria-hidden="true">
              <rect width="64" height="64" rx="16" fill="#111111" />
              <path
                d="M15 39 A20 20 0 1 1 49 39"
                fill="none"
                stroke="#C6F432"
                strokeWidth="5"
                strokeLinecap="butt"
              />
              <path
                d="M21 36 A13 13 0 1 1 43 36"
                fill="none"
                stroke="#C6F432"
                strokeWidth="5"
                strokeLinecap="butt"
              />
              <path
                d="M16 47 L32 31 L48 47"
                fill="none"
                stroke="#C6F432"
                strokeWidth="6.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </svg>
            <div>
              <h1 className="text-lg font-extrabold">Masuk Petugas</h1>
              <p className="text-xs text-[var(--muted)]">
                Raksaka: Operator BPBD Banten/Lampung atau PIC Posko Evakuasi
              </p>
            </div>
          </div>

          {infoPesan && (
            <div className="mt-4">
              <AlertBanner tingkat="waspada" judul="Akses Terbatas" pesan={infoPesan} />
            </div>
          )}

          {errorMsg && (
            <div className="mt-4">
              <AlertBanner tingkat="darurat" judul="Login Gagal" pesan={errorMsg} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[var(--ink)]">
                Email Petugas
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@instansi.go.id"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 text-sm text-[var(--ink)] focus:border-[#111111]"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-[var(--ink)]">
                Kata Sandi
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 text-sm text-[var(--ink)] focus:border-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-bold text-[#C6F432] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Memeriksa kredensial..." : "Masuk ke Sistem"}</span>
            </button>
          </form>

          <p className="mt-4 rounded-[12px] bg-[var(--paper)] p-3 text-[11px] leading-relaxed text-[var(--muted)]">
            Pembuatan akun BPBD maupun PIC dilakukan secara lokal melalui skrip CLI{" "}
            <code className="font-mono text-[var(--ink)]">scripts/create_user.py</code> untuk
            menjaga keamanan sistem.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--paper)] text-sm text-[var(--muted)]">
          Memuat halaman masuk...
        </div>
      }
    >
      <MasukFormInner />
    </Suspense>
  );
}
