import { PageHeader } from "@/components/page-header";
import { DiscussionPanel } from "@/components/discussion/discussion-panel";

export default function ClientDiscussionPage() {
  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Diskusi" description="Tanya admin seputar pesananmu" />
      <div className="flex min-h-0 flex-1 flex-col">
        <DiscussionPanel />
      </div>
    </div>
  );
}
