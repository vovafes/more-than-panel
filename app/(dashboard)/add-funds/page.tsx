import { Topbar } from '@/components/Topbar';
import { AddFundsForm } from '@/components/AddFundsForm';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';

export default async function AddFundsPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';
  return (
    <>
      <Topbar title="Add Funds" subtitle="Top up your wallet." balance={balance} />
      <AddFundsForm initialBalance={balance} />
    </>
  );
}
