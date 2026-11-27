"use client";

import { LogOut, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { startNavigation } from "@/lib/navigation-progress";

interface SettingsPanelProps {
  name: string;
  email: string;
}

export function SettingsPanel({ name, email }: SettingsPanelProps) {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    if (signingOut || deleting) {
      return;
    }
    setSigningOut(true);
    setError(null);
    let navigating = false;
    try {
      const res = await authClient.signOut();
      if (res && typeof res === "object" && "error" in res && res.error) {
        setError("Gagal keluar dari akun. Silakan coba lagi.");
        return;
      }
      navigating = true;
      startNavigation("/login");
      router.push("/login");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan saat keluar dari akun.");
    } finally {
      if (!navigating) {
        setSigningOut(false);
      }
    }
  }

  async function handleDeleteAccount() {
    if (confirmText !== "HAPUS") {
      setError('Ketik "HAPUS" untuk mengonfirmasi penghapusan akun.');
      return;
    }

    setDeleting(true);
    setError(null);
    let navigating = false;
    try {
      const res = await fetch("/api/app/account", { method: "DELETE" });
      if (!res.ok) {
        setError("Gagal menghapus akun. Silakan coba lagi.");
        return;
      }
      try {
        await authClient.signOut();
      } catch {
        // Akun dan sesi sudah dihapus di server; lanjutkan redirect.
      }
      navigating = true;
      startNavigation("/");
      router.push("/");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan saat menghapus akun.");
    } finally {
      if (!navigating) {
        setDeleting(false);
      }
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card>
        <h2 className="text-sm sm:text-base font-semibold">Profil Akun</h2>
        <div className="mt-3 sm:mt-4 grid gap-2.5 sm:gap-3 sm:grid-cols-2 text-xs sm:text-sm">
          <div>
            <p className="text-muted">Nama</p>
            <p className="mt-0.5 font-medium">{name}</p>
          </div>
          <div>
            <p className="text-muted">Email</p>
            <p className="mt-0.5 font-medium break-all">{email}</p>
          </div>
        </div>
        <div className="mt-4 sm:mt-5">
          <Button
            variant="secondary"
            onClick={handleSignOut}
            disabled={signingOut || deleting}
          >
            <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {signingOut ? "Keluar..." : "Keluar dari Akun"}
          </Button>
        </div>
      </Card>

      <Card className="border-danger/30">
        <h2 className="text-sm sm:text-base font-semibold text-danger">Hapus Akun</h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Menghapus akun akan menghapus seluruh project, pertanyaan, PRD, task,
          dan token API secara permanen. Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="mt-3 sm:mt-4 flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center">
          <Input
            aria-label="Konfirmasi hapus akun"
            placeholder='Ketik "HAPUS" untuk konfirmasi'
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className="sm:max-w-xs"
          />
          <Button
            variant="danger"
            onClick={handleDeleteAccount}
            disabled={deleting || confirmText !== "HAPUS"}
          >
            <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {deleting ? "Menghapus..." : "Hapus Akun Permanen"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2.5 sm:mt-3 text-xs sm:text-sm text-danger">
            {error}
          </p>
        )}
      </Card>
    </div>
  );
}

