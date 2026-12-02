"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { NavShell } from "@/components/ui/NavShell";
import { AlertBanner, EmptyState, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import { DemoBadge, StatusPill } from "@/components/ui/StatusBadge";
import { ApiClientError, createPosko, deletePosko, fetchPoskoAll, updatePosko } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CRATER_LAT, CRATER_LON, downloadGeoJson, haversineKm } from "@/lib/format";
import { BPBD_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";
import type { PoskoPayload, PoskoProperties, StatusLogistik } from "@/lib/types";

const EMPTY_FORM: PoskoPayload = {
  nama_posko: "",
  wilayah: "",
  latitude: -6.07,
  longitude: 105.88,
  kapasitas_total: 200,
  jumlah_pengungsi: 0,
  status_logistik: "Aman",
  fasilitas_medis: true,
  kontak_pic: "Pusdalops BPBD (menunggu data resmi)",
  catatan: "",
  is_demo: false,
};

export default function KelolaPoskoBpbdPage() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const { pushToast } = useUi();

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"jarak" | "sisa" | "nama">("jarak");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PoskoPayload>(EMPTY_FORM);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const poskoQuery = useQuery({
    queryKey: ["posko-all", 20],
    queryFn: () => fetchPoskoAll({ radiusAman: 20 }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: PoskoPayload) => {
      if (!token) throw new ApiClientError("TIDAK_TERAUTENTIKASI", "Silakan masuk kembali.", 401);
      if (editingId !== null) {
        return updatePosko(editingId, payload, token);
      }
      return createPosko(payload, token);
    },
    onSuccess: () => {
      pushToast(
        "sukses",
        editingId !== null ? "Data posko berhasil diperbarui." : "Posko baru berhasil ditambahkan.",
      );
      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ["posko-all"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (err) => {
      pushToast("galat", err instanceof Error ? err.message : "Gagal menyimpan posko.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => {
      if (!token) throw new ApiClientError("TIDAK_TERAUTENTIKASI", "Silakan masuk kembali.", 401);
      return deletePosko(id, token);
    },
    onSuccess: () => {
      pushToast("sukses", "Posko berhasil dihapus.");
      queryClient.invalidateQueries({ queryKey: ["posko-all"] });
    },
    onError: (err) => {
      pushToast("galat", err instanceof Error ? err.message : "Gagal menghapus posko.");
    },
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (poskoQuery.data?.features ?? [])
      .map((f) => f.properties)
      .filter(
        (p) => !q || p.nama_posko.toLowerCase().includes(q) || p.wilayah.toLowerCase().includes(q),
      );
    return list.sort((a, b) => {
      if (sortBy === "sisa") return b.sisa_kapasitas - a.sisa_kapasitas;
      if (sortBy === "nama") return a.nama_posko.localeCompare(b.nama_posko);
      return a.jarak_kawah_km - b.jarak_kawah_km;
    });
  }, [poskoQuery.data, search, sortBy]);

  const previewJarak = haversineKm(form.latitude, form.longitude, CRATER_LAT, CRATER_LON);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p: PoskoProperties) => {
    setEditingId(p.id);
    setForm({
      nama_posko: p.nama_posko,
      wilayah: p.wilayah,
      latitude: p.latitude,
      longitude: p.longitude,
      kapasitas_total: p.kapasitas_total,
      jumlah_pengungsi: p.jumlah_pengungsi,
      status_logistik: p.status_logistik,
      fasilitas_medis: p.fasilitas_medis,
      kontak_pic: p.kontak_pic,
      catatan: p.catatan ?? "",
      is_demo: p.is_demo,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  return (
    <NavShell items={BPBD_NAV_ITEMS} showDarkToggle>
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Manajemen Data Induk BPBD
            </p>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">Kelola Posko Evakuasi</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {poskoQuery.data && (
              <button
                type="button"
                onClick={() => downloadGeoJson("posko-bpbd.geojson", poskoQuery.data)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Ekspor GeoJSON</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Posko</span>
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau wilayah..."
            className="min-h-[44px] flex-1 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm"
          />
          <select
            aria-label="Urutkan tabel"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "jarak" | "sisa" | "nama")}
            className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-semibold"
          >
            <option value="jarak">Urut: Terdekat Kawah</option>
            <option value="sisa">Urut: Sisa Kapasitas Terbesar</option>
            <option value="nama">Urut: Nama A-Z</option>
          </select>
        </div>

        {poskoQuery.isLoading ? (
          <SkeletonBlock className="h-64" />
        ) : poskoQuery.isError ? (
          <EmptyState
            judul="Gagal memuat data posko"
            deskripsi="Tidak dapat terhubung ke server API."
            aksi={
              <button
                type="button"
                onClick={() => void poskoQuery.refetch()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            judul="Belum ada posko yang cocok"
            deskripsi="Ubah kata kunci pencarian atau tambahkan posko baru."
          />
        ) : (
          <div className="overflow-x-auto rounded-[16px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--line)] bg-[var(--paper)] text-[11px] uppercase text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">Posko</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Jarak Kawah</th>
                  <th className="px-4 py-3">Keterisian</th>
                  <th className="px-4 py-3">Logistik</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--paper)]/60">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[var(--ink)]">{p.nama_posko}</span>
                        {p.is_demo && <DemoBadge />}
                      </div>
                      <p className="text-[11px] text-[var(--muted)]">{p.wilayah}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={p.status_tampil} />
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{p.jarak_kawah_km} km</td>
                    <td className="px-4 py-3 tabular-nums">
                      <strong>{p.jumlah_pengungsi}</strong> / {p.kapasitas_total} (sisa{" "}
                      {p.sisa_kapasitas})
                    </td>
                    <td className="px-4 py-3 font-medium">{p.status_logistik}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Ubah ${p.nama_posko}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--line)] hover:bg-[var(--paper)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus posko "${p.nama_posko}"?`)) {
                              deleteMutation.mutate(p.id);
                            }
                          }}
                          aria-label={`Hapus ${p.nama_posko}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E5484D]/40 text-[#E5484D] hover:bg-[#E5484D]/10"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Formulir Posko"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/45 p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="text-base font-extrabold">
                {editingId !== null ? "Perbarui Data Posko" : "Tambah Posko Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {previewJarak <= 20 && (
              <AlertBanner
                tingkat="waspada"
                judul={`Koordinat berada di zona KRB (${previewJarak.toFixed(2)} km dari kawah)`}
                pesan="Posko dalam radius <= 20 km akan otomatis bertanda Berisiko."
              />
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="posko-nama" className="block text-xs font-semibold">
                  Nama Posko
                </label>
                <input
                  id="posko-nama"
                  required
                  value={form.nama_posko}
                  onChange={(e) => setForm({ ...form, nama_posko: e.target.value })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="posko-wilayah" className="block text-xs font-semibold">
                  Wilayah
                </label>
                <input
                  id="posko-wilayah"
                  required
                  value={form.wilayah}
                  onChange={(e) => setForm({ ...form, wilayah: e.target.value })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="posko-lat" className="block text-xs font-semibold">
                  Lintang (Lat)
                </label>
                <input
                  id="posko-lat"
                  type="number"
                  step="0.000001"
                  required
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="posko-lon" className="block text-xs font-semibold">
                  Bujur (Lon)
                </label>
                <input
                  id="posko-lon"
                  type="number"
                  step="0.000001"
                  required
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="posko-kapasitas" className="block text-xs font-semibold">
                  Kapasitas Total
                </label>
                <input
                  id="posko-kapasitas"
                  type="number"
                  min={1}
                  required
                  value={form.kapasitas_total}
                  onChange={(e) => setForm({ ...form, kapasitas_total: Number(e.target.value) })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="posko-pengungsi" className="block text-xs font-semibold">
                  Jumlah Pengungsi
                </label>
                <input
                  id="posko-pengungsi"
                  type="number"
                  min={0}
                  max={form.kapasitas_total}
                  required
                  value={form.jumlah_pengungsi}
                  onChange={(e) => setForm({ ...form, jumlah_pengungsi: Number(e.target.value) })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="posko-logistik" className="block text-xs font-semibold">
                  Status Logistik
                </label>
                <select
                  id="posko-logistik"
                  value={form.status_logistik}
                  onChange={(e) =>
                    setForm({ ...form, status_logistik: e.target.value as StatusLogistik })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm"
                >
                  <option value="Aman">Aman</option>
                  <option value="Menipis">Menipis</option>
                  <option value="Kritis">Kritis</option>
                </select>
              </div>
              <div>
                <label htmlFor="posko-kontak" className="block text-xs font-semibold">
                  Kontak PIC
                </label>
                <input
                  id="posko-kontak"
                  required
                  value={form.kontak_pic}
                  onChange={(e) => setForm({ ...form, kontak_pic: e.target.value })}
                  className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-sm"
                />
              </div>
              <label className="sm:col-span-2 flex cursor-pointer items-center gap-2 pt-1 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.fasilitas_medis}
                  onChange={(e) => setForm({ ...form, fasilitas_medis: e.target.checked })}
                />
                <span>Tersedia fasilitas medis / P3K</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] rounded-full border border-[var(--line)] px-4 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="min-h-[44px] rounded-full bg-[#111111] px-5 text-xs font-bold text-[#C6F432]"
              >
                {saveMutation.isPending ? "Menyimpan..." : "Simpan Posko"}
              </button>
            </div>
          </form>
        </div>
      )}
    </NavShell>
  );
}
