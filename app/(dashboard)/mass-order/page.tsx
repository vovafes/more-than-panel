import { Layers } from 'lucide-react';
import { Topbar } from '@/components/Topbar';
import { PlaceholderCard } from '@/components/PlaceholderCard';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';

export default async function MassOrderPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';
  return (
    <>
      <Topbar title="Mass Order" subtitle="Push hundreds of orders at once." balance={balance} />
      <PlaceholderCard
        icon={Layers}
        title="Mass Order"
        description="Paste up to a few thousand link / quantity rows and dispatch them in a single batch — splits per provider automatically."
      />
    </>
  );
}
