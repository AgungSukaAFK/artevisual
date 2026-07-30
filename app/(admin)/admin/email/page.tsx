import { Mail } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTanggalJam } from "@/lib/format";
import { EmailBlastForm } from "./email-blast-form";
import { EmailReportDialog } from "./email-report-dialog";

export const dynamic = "force-dynamic";

type Campaign = {
  id: string;
  subject: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
};

export default async function AdminEmailPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).single()
    : { data: null };

  const isOwner = profile?.role === "owner";
  const admin = createAdminClient();

  const [{ count }, { data: campaigns }] = await Promise.all([
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("email_opt_in", true)
      .not("email", "is", null),
    admin
      .from("email_campaigns")
      .select(
        "id, subject, recipient_count, sent_count, failed_count, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const recipientCount = count ?? 0;
  const history = (campaigns ?? []) as Campaign[];

  return (
    <div>
      <PageHeader
        title="Email Blast"
        description={
          isOwner
            ? "Pantau performa campaign email yang sudah dikirim."
            : "Kirim email promosi ke seluruh klien terdaftar."
        }
      />

      <div className="mx-auto max-w-3xl space-y-6 p-6">
        {!isOwner && <EmailBlastForm recipientCount={recipientCount} />}

        <Card>
          <CardHeader>
            <CardTitle>Riwayat Pengiriman</CardTitle>
            <CardDescription>20 campaign terakhir.</CardDescription>
            {isOwner && (
              <CardAction>
                <EmailReportDialog />
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                <Mail className="size-6 opacity-50" />
                Belum ada email yang dikirim.
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-4 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.subject}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {formatTanggalJam(c.created_at)} · {c.sent_count}/
                        {c.recipient_count} terkirim
                      </p>
                    </div>
                    {c.failed_count > 0 ? (
                      <Badge
                        variant="secondary"
                        className="bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                      >
                        {c.failed_count} gagal
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        Sukses
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
