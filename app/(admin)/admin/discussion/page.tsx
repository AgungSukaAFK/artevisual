import { PageHeader } from "@/components/page-header";
import { DiscussionPanel } from "@/components/discussion/discussion-panel";

export default function AdminDiscussionPage() {
  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Diskusi Klien" description="Semua percakapan masuk" />
      <div className="flex min-h-0 flex-1 flex-col">
        <DiscussionPanel />
      </div>
    </div>
  );
}
