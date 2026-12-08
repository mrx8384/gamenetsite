"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImageOff, X } from "lucide-react";
import { toast } from "sonner";
import { setGameRequestItemInstalled } from "@/features/game-requests/actions";
import { cn } from "@/lib/utils";

export interface RequestItemView {
  id: string;
  name: string;
  platform: string;
  imageUrl: string | null;
  /** Staff mark «ریخته شد» (stored in the database). */
  installed: boolean;
}

const fa = (n: number) => n.toLocaleString("fa-IR");

/**
 * Games of one request. Staff tap a game after copying it to the console: the cover turns grey with a big cross and a
 * «ریخته شد» label; tapping again removes the mark. The state is saved on the server (shared between staff, kept after
 * a reload) and never changes the request's own status.
 */
export function RequestItems({ items }: { items: RequestItemView[] }) {
  const router = useRouter();
  const [, startTransition] = React.useTransition();
  // Optimistic marks until the refreshed server data arrives.
  const [optimistic, setOptimistic] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => setOptimistic({}), [items]);

  const isOn = (it: RequestItemView) => optimistic[it.id] ?? it.installed;
  const done = items.filter(isOn).length;

  const toggle = (it: RequestItemView) => {
    const want = !isOn(it);
    setOptimistic((o) => ({ ...o, [it.id]: want }));
    startTransition(async () => {
      const res = await setGameRequestItemInstalled(it.id, want);
      if (res.ok) {
        router.refresh();
        return;
      }
      toast.error(res.error);
      setOptimistic((o) => {
        const rest = { ...o };
        delete rest[it.id];
        return rest;
      });
    });
  };

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center justify-between gap-2 text-xs leading-6 text-muted-foreground">
        <span>روی هر بازی بزنید تا بعد از ریختن روی کنسول علامت بخورد.</span>
        {done > 0 ? (
          <span className="font-semibold text-foreground">
            {fa(done)} از {fa(items.length)} ریخته شد
          </span>
        ) : null}
      </p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
        {items.map((it) => {
          const on = isOn(it);
          return (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => toggle(it)}
                aria-pressed={on}
                title={on ? "ریخته شد — برای برداشتن علامت دوباره بزنید" : "ریخته شد"}
                aria-label={`${it.name}: ${on ? "ریخته شد (برای برداشتن علامت بزنید)" : "علامت بزنید: ریخته شد"}`}
                className="group block w-full cursor-pointer text-start outline-none"
              >
                <span
                  className={cn(
                    "relative block aspect-[3/4] overflow-hidden rounded-lg border bg-secondary transition",
                    "group-hover:ring-2 group-hover:ring-brand-green group-focus-visible:ring-2 group-focus-visible:ring-brand-green group-active:scale-[0.97]",
                    on && "border-destructive/60",
                  )}
                >
                  {it.imageUrl ? (
                    <Image src={it.imageUrl} alt="" fill sizes="(min-width:1024px) 10vw, (min-width:640px) 18vw, 30vw" className={cn("object-cover transition", on && "opacity-45 grayscale")} />
                  ) : (
                    <ImageOff className="absolute inset-0 m-auto size-6 text-muted-foreground" aria-hidden />
                  )}
                  {on ? (
                    <>
                      <span className="pointer-events-none absolute inset-0 grid place-items-center">
                        <X className="size-14 stroke-[3] text-destructive drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" aria-hidden />
                      </span>
                      <span className="pointer-events-none absolute end-1 top-1 rounded bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-white">ریخته شد</span>
                    </>
                  ) : null}
                  <span className="ltr absolute bottom-1 start-1 rounded bg-brand-black/75 px-1.5 text-[10px] font-bold text-white">{it.platform}</span>
                </span>
                <span className={cn("mt-1 line-clamp-2 block text-xs font-medium leading-5", on && "text-muted-foreground line-through")}>{it.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
