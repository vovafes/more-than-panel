import { Sidebar } from '@/components/Sidebar';

// All dashboard pages render fresh — they reflect wallet balance and order
// state in real time, so we opt out of RSC caching at the segment root.
export const dynamic = 'force-dynamic';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 px-6 py-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
