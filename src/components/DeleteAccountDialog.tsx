"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useAuth, useToast } from "@/components/providers";
import { Button, Sheet } from "@/components/ui";
import { useT } from "@/lib/i18n";

export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { logout } = useAuth();
  const toast = useToast();
  const { t } = useT();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function close() {
    if (busy) return;
    setChecked(false);
    setErr(null);
    onClose();
  }

  async function handleDelete() {
    if (!checked || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.auth.deleteAccount();
      toast("success", t("Your Rydnow account has been permanently deleted."));
      setChecked(false);
      onClose();
      logout();
    } catch (e) {
      const msg = errorMessage(e);
      setErr(msg);
      toast("error", msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t("Delete account")}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            block
            variant="danger"
            disabled={!checked}
            loading={busy}
            onClick={() => void handleDelete()}
          >
            {t("Permanently delete account")}
          </Button>
          <Button block variant="secondary" disabled={busy} onClick={close}>
            {t("Cancel")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-sm text-ink">
        <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-3.5 text-red-900 ring-1 ring-red-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="leading-relaxed">
            {t("This action is permanent and cannot be undone. You will be signed out immediately.")}
          </p>
        </div>

        <ul className="list-disc space-y-1.5 pl-5 text-muted">
          <li>{t("Your account will be permanently deactivated and you will no longer be able to sign in.")}</li>
          <li>{t("Personal details such as your name, phone number, email, and profile photo will be removed.")}</li>
          <li>{t("Any active ride, parcel delivery, or waste pickup must be completed or cancelled first.")}</li>
          <li>{t("Past trip and payment ledger records may be retained where required for accounting, disputes, or law.")}</li>
        </ul>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-line">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            disabled={busy}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
          />
          <span className="text-sm font-medium text-ink">
            {t("I understand that deleting my Rydnow account is permanent.")}
          </span>
        </label>

        {err && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 ring-1 ring-red-200">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  );
}
