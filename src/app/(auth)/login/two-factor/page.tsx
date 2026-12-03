import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { TwoFactorForm } from "@/components/auth/two-factor-form";
import { Alert } from "@/components/ui/alert";
import { resendSecondsLeft } from "@/features/bale/logic";
import { getPendingLogin } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/identifiers";

export const metadata: Metadata = { title: "کد ورود از بله", robots: { index: false } };

export default function TwoFactorPage({ searchParams }: PageProps<"/login/two-factor">) {
  return (
    <AuthCard title="ورود دومرحله‌ای" description="کد ۶ رقمی را که ربات بله برایتان فرستاد وارد کنید.">
      <Pending searchParams={searchParams as Promise<{ next?: string }>} />
    </AuthCard>
  );
}

async function Pending({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeRedirectPath((await searchParams).next, "/admin");
  const p = await getPendingLogin();
  if (!p) {
    return (
      <div className="grid gap-4">
        <Alert>زمان ورود تمام شده یا ورودی در انتظار کد نیست. لطفاً دوباره وارد شوید.</Alert>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-center font-semibold text-link hover:underline">
          بازگشت به صفحهٔ ورود
        </Link>
      </div>
    );
  }
  return <TwoFactorForm name={p.user.name} next={next} sent={!!p.secondFactorSentAt} cooldown={resendSecondsLeft(p.secondFactorSentAt)} />;
}
