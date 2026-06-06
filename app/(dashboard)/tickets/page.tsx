import { LifeBuoy } from 'lucide-react';
import { Topbar } from '@/components/Topbar';
import { PlaceholderCard } from '@/components/PlaceholderCard';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';

export default async function TicketsPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';
  return (
    <>
      <Topbar title="Tickets" subtitle="Talk to support." balance={balance} />
      <PlaceholderCard
        icon={LifeBuoy}
        title="Support Tickets"
        description="Open a ticket, attach screenshots, get answers from staff. Read receipts + email digest of new replies."
      />
    </>
  );
}
