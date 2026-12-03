"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Copy, Hourglass, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { DeleteButton } from "@/components/admin/store/delete-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { deleteGameRequest, saveGameRequestNote, setGameRequestStatus } from "@/features/game-requests/actions";
import type { GameRequestStatusKey } from "@/features/game-requests/constants";

export function GameRequestActions({ id, status, staffNote, canDelete, copyText }: { id: string; status: GameRequestStatusKey; staffNote: string; canDelete: boolean; copyText: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [note, setNote] = React.useState(staffNote);

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status !== "IN_PROGRESS" ? (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => setGameRequestStatus(id, "IN_PROGRESS"))}>
            <Hourglass /> در حال انجام
          </Button>
        ) : null}
        {status !== "DONE" ? (
          <Button size="sm" disabled={pending} onClick={() => run(() => setGameRequestStatus(id, "DONE"))}>
            <CheckCheck /> انجام شد
          </Button>
        ) : null}
        {status !== "NEW" ? (
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => setGameRequestStatus(id, "NEW"))}>
            <RotateCcw /> برگشت به جدید
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            void navigator.clipboard.writeText(copyText).then(
              () => toast.success("لیست کپی شد."),
              () => toast.error("کپی نشد."),
            )
          }
        >
          <Copy /> کپی لیست
        </Button>
        {canDelete ? <DeleteButton title="حذف این درخواست؟" description="درخواست و لیست بازی‌هایش برای همیشه حذف می‌شود." action={deleteGameRequest.bind(null, id)} /> : null}
      </div>
      <div className="flex items-start gap-2">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={1} maxLength={1000} placeholder="یادداشت داخلی (فقط کارکنان می‌بینند)" aria-label="یادداشت داخلی" className="min-h-10 flex-1" />
        <Button variant="outline" size="sm" className="mt-0.5" disabled={pending || note === staffNote} onClick={() => run(() => saveGameRequestNote(id, note))}>
          <Save /> ذخیره
        </Button>
      </div>
    </div>
  );
}
