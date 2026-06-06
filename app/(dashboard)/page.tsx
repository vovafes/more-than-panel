import { NewOrderForm } from '@/components/NewOrderForm';
import { Topbar } from '@/components/Topbar';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';

export default async function NewOrderPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';
  return (
    <>
      <Topbar title="New Order" subtitle="Launch orders, watch numbers go up." balance={balance} />
      <NewOrderForm initialBalance={balance} />
    </>
  );
}
