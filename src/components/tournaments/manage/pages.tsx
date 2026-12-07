import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Trophy } from "lucide-react";
import { TournamentBoard } from "@/components/tournaments/board";
import { ParticipantsManager, StatusControls } from "@/components/tournaments/manage/controls";
import { StartPreviewCard } from "@/components/tournaments/manage/start-preview";
import { startPreview } from "@/features/tournaments/preview";
import { TournamentEntriesCard } from "@/components/tournaments/manage/entries";
import { emptyTournament, TournamentForm, type TournamentFormValues } from "@/components/tournaments/manage/tournament-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FORMAT_LABELS, hiddenFromPublic, publicHideAt, STATUS_BADGE, STATUS_LABELS } from "@/features/tournaments/constants";
import { tournamentRole } from "@/features/tournaments/permissions";
import { env } from "@/lib/env";
import { CoOrganizersCard, LiveCard, PublicVisibilityCard, ReserveCard, ShareCard, WaitlistCard } from "@/components/tournaments/manage/community";
import { isoToTehranInput } from "@/features/tournaments/time";
import { getManagedTournaments, getTournamentForManage, getTournamentPrivate, type TournamentView } from "@/features/tournaments/queries";
import { formatDateTime, formatNumber } from "@/lib/format";

type Actor = { id: string; role: "ADMIN" | "USER" | "PARTNER" | "SUPPORT" };

export async function ManagedTournamentList({ user, basePath, canCreate }: { user: Actor; basePath: string; canCreate: boolean }) {
  const list = await getManagedTournaments(user);
  const now = new Date();
  return (
    <div className="space-y-4">
      {canCreate ? (
        <Button asChild><Link href={`${basePath}/new`}><Plus /> تورنومنت جدید</Link></Button>
      ) : null}
      {list.length === 0 ? (
        <EmptyState icon={Trophy} title="هنوز تورنومنتی ساخته نشده" description={canCreate ? "اولین تورنومنت را بسازید." : undefined} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>شرکت‌کنندگان</TableHead>
              <TableHead>شروع</TableHead>
              <TableHead>وضعیت</TableHead>
              {user.role === "ADMIN" ? <TableHead>برگزارکننده</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((t) => (
              <TableRow key={t.id}>
                <TableCell><Link href={`${basePath}/${t.id}`} className="font-medium text-link hover:underline">{t.name}</Link><p className="text-xs text-muted-foreground">{t.game}</p></TableCell>
                <TableCell className="text-sm">{FORMAT_LABELS[t.format]}</TableCell>
                <TableCell>{formatNumber(t._count.participants)}{t.maxParticipants ? ` / ${formatNumber(t.maxParticipants)}` : ""}</TableCell>
                <TableCell className="whitespace-nowrap text-sm">{t.startsAt ? formatDateTime(t.startsAt) : "—"}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={STATUS_BADGE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                    {hiddenFromPublic(t, now) ? <Badge variant="outline">مخفی از سایت</Badge> : null}
                  </div>
                </TableCell>
                {user.role === "ADMIN" ? <TableCell className="text-sm">{t.organizer?.role === "PARTNER" ? (t.organizer.partnerProfile?.businessName ?? t.organizer.name) : "اتم"}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export function NewTournament({ basePath }: { basePath: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>تورنومنت جدید</CardTitle></CardHeader>
      <CardContent><TournamentForm initial={emptyTournament} basePath={basePath} /></CardContent>
    </Card>
  );
}

function formValues(t: TournamentView): TournamentFormValues {
  return {
    name: t.name,
    game: t.game,
    platform: t.platform ?? "",
    description: t.description ?? "",
    rules: t.rules ?? "",
    prize: t.prize ?? "",
    entryFeeNote: t.entryFeeNote ?? "",
    entryFeeToman: BigInt(t.entryFee) > BigInt(0) ? (BigInt(t.entryFee) / BigInt(10)).toString() : "",
    startsAtLocal: isoToTehranInput(t.startsAt),
    regOpensLocal: isoToTehranInput(t.registrationOpensAt),
    regClosesLocal: isoToTehranInput(t.registrationClosesAt),
    format: t.format,
    maxParticipants: t.maxParticipants?.toString() ?? "",
    checkInMinutes: t.checkInMinutes?.toString() ?? "",
    allowSelfRegistration: t.allowSelfRegistration,
    thirdPlaceMatch: t.thirdPlaceMatch,
    doubleRoundRobin: t.doubleRoundRobin,
    groupCount: t.groupCount?.toString() ?? "",
    advancePerGroup: t.advancePerGroup?.toString() ?? "",
    pointsWin: String(t.pointsWin),
    pointsDraw: String(t.pointsDraw),
    pointsLoss: String(t.pointsLoss),
    grandFinal: t.grandFinal,
    losersBracket: t.losersBracket,
    chanceCount: t.chanceCount.toString(),
    tiebreak: t.tiebreak,
    swissRounds: t.swissRounds ? String(t.swissRounds) : "",
    leaderboardRounds: String(t.leaderboardRounds ?? 1),
    teamSize: t.teamSize ? String(t.teamSize) : "",
    signupQuestions: t.signupQuestions,
    allowPlayerReports: t.allowPlayerReports,
    allowPredictions: t.allowPredictions,
    waitlistEnabled: t.waitlistEnabled,
    reserveEnabled: t.reserveEnabled,
  };
}

export async function ManageTournament({ id, user, basePath }: { id: string; user: Actor; basePath: string }) {
  const t = await getTournamentForManage(id);
  const role = t ? await tournamentRole(user, t) : null;
  if (!t || !role) notFound();
  const owner = role === "owner";
  const priv = await getTournamentPrivate(t.id);
  const started = t.status === "IN_PROGRESS" || t.status === "COMPLETED";
  const editable = t.status === "DRAFT" || t.status === "REGISTRATION";
  const preview = editable ? startPreview(t, t.participants.map((p) => p.id), Object.fromEntries(t.participants.map((p) => [p.id, p.chances]))) : null;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black">{t.name}</h1>
          <Badge variant={STATUS_BADGE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
          <span className="text-sm text-muted-foreground">{FORMAT_LABELS[t.format]} · {t.game}</span>
        </div>
        <StatusControls id={t.id} slug={t.slug} status={t.status} participantCount={t.participants.length} basePath={basePath} owner={owner} hasFee={BigInt(t.entryFee) > BigInt(0)} reserveEnabled={t.reserveEnabled} notCheckedIn={t.checkInMinutes !== null ? t.participants.filter((p) => !p.checkedInAt).length : null} />
        {t.status === "DRAFT" ? <p className="text-sm text-muted-foreground">پیش‌نویس در سایت نمایش داده نمی‌شود. با «انتشار» ثبت‌نام باز و تورنومنت در صفحهٔ تورنومنت‌ها دیده می‌شود.</p> : null}
      </div>
      {started ? (
        <section className="space-y-3" aria-labelledby="board-title">
          <h2 id="board-title" className="text-lg font-bold">جدول و نتایج</h2>
          <p className="text-sm text-muted-foreground">{t.format === "LEADERBOARD" ? "امتیاز هر نفر را در خانهٔ هر دور وارد کنید." : "برای ثبت یا اصلاح نتیجه روی هر بازی کلیک کنید."}</p>
          <TournamentBoard t={t} manage tools />
        </section>
      ) : null}
      {owner ? <TournamentEntriesCard tournamentId={t.id} isAdmin={user.role === "ADMIN"} /> : null}
      {preview ? <StartPreviewCard preview={preview} names={Object.fromEntries(t.participants.map((p) => [p.id, p.name]))} checkIn={t.checkInMinutes !== null} /> : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <CardHeader><CardTitle className="text-base">شرکت‌کنندگان</CardTitle></CardHeader>
          <CardContent><ParticipantsManager tournamentId={t.id} participants={t.participants} editable={editable} max={t.maxParticipants} checkIn={t.checkInMinutes !== null} inProgress={t.status === "IN_PROGRESS"} teamSize={t.teamSize} answers={priv.answers} questions={t.signupQuestions} payment={priv.payment} chanceCount={t.chanceCount} /></CardContent>
        </Card>
        <div className="space-y-6">
          {owner ? (
            <Card>
              <CardHeader><CardTitle className="text-base">تنظیمات</CardTitle></CardHeader>
              <CardContent><TournamentForm id={t.id} initial={formValues(t)} basePath={basePath} structureLocked={started} /></CardContent>
            </Card>
          ) : (
            <p className="rounded-xl border bg-secondary/40 p-4 text-sm text-muted-foreground">شما همکار برگزاری این تورنومنت هستید. تنظیمات، انتشار، لغو و حذف با برگزارکنندهٔ اصلی است.</p>
          )}
          {editable && (priv.waitlist.length > 0 || t.maxParticipants) ? <WaitlistCard list={priv.waitlist} enabled={t.waitlistEnabled} isFree={BigInt(t.entryFee) === BigInt(0)} /> : null}
          {t.status !== "DRAFT" && t.status !== "CANCELLED" ? <LiveCard tournamentId={t.id} url={`${env.APP_URL.replace(/\/$/, "")}/tournaments/${encodeURIComponent(t.slug)}/live`} notice={t.liveNotice} /> : null}
          {t.reserveEnabled || priv.reserves.length ? (
            <ReserveCard reserves={priv.reserves} participants={t.participants.map((p) => ({ id: p.id, name: p.name }))} canAdmit={editable && (!t.maxParticipants || t.participants.length < t.maxParticipants)} enabled={t.reserveEnabled} />
          ) : null}
          {owner && t.status !== "DRAFT" && t.status !== "CANCELLED" ? <PublicVisibilityCard tournamentId={t.id} days={t.publicDaysAfterEnd} status={t.status} hideAt={publicHideAt(visRow(t))?.toISOString() ?? null} hidden={hiddenFromPublic(visRow(t), new Date())} /> : null}
          {owner ? <CoOrganizersCard tournamentId={t.id} list={priv.coOrganizers} /> : null}
          <ShareCard tournamentId={t.id} slug={t.slug} published={t.status !== "DRAFT"} origin={env.APP_URL.replace(/\/$/, "")} />
        </div>
      </div>
    </div>
  );
}

const visRow = (t: Pick<TournamentView, "status" | "completedAt" | "publicDaysAfterEnd">) => ({ status: t.status, completedAt: t.completedAt ? new Date(t.completedAt) : null, publicDaysAfterEnd: t.publicDaysAfterEnd });
