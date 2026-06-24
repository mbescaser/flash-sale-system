import { useDeferredValue, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFlashSales, usePurchaseProduct } from '@/features/flash-sales/api/hooks';

import { FlashSale } from './flash-sale';

export function FlashSaleProducts() {
  const [userIdentifier, setUserIdentifier] = useState('');
  const deferredUserIdentifier = useDeferredValue(userIdentifier);

  const purchase = usePurchaseProduct();

  const {
    data: flashSales,
    isPending: isFlashSalesPending,
    isError: isFlashSalesError,
    refetch: refetchFlashSales,
  } = useFlashSales();

  const isUserIdentifierDisabled = isFlashSalesPending || purchase.isPending;

  const handlePurchase = (flashSaleId: string, productId: string) => {
    purchase.mutate({
      flashSaleId,
      productId,
      userIdentifier: userIdentifier.trim(),
    });
  };

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <Field data-disabled={isUserIdentifierDisabled || undefined}>
        <FieldLabel htmlFor="user-identifier">User identifier</FieldLabel>
        <Input
          id="user-identifier"
          type="text"
          value={userIdentifier}
          disabled={isUserIdentifierDisabled}
          onChange={(event) => setUserIdentifier(event.target.value)}
          placeholder="Enter your user ID to purchase"
        />
      </Field>

      {isFlashSalesPending && (
        <p className="text-muted-foreground text-sm">Fetching flash sales…</p>
      )}

      {isFlashSalesError && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetchFlashSales()}
          className="w-fit"
        >
          Retry
        </Button>
      )}

      {!isFlashSalesPending && !isFlashSalesError && flashSales?.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No flash sales yet. Deploy the backend to seed data.
        </p>
      )}

      {!isFlashSalesPending &&
        !isFlashSalesError &&
        flashSales?.map((flashSale) => (
          <FlashSale
            key={flashSale.id}
            flashSaleId={flashSale.id}
            userIdentifier={deferredUserIdentifier}
            purchase={purchase}
            onPurchase={handlePurchase}
            onMissingUserIdentifier={() =>
              toast.error('Enter a user identifier before buying.')
            }
          />
        ))}
    </div>
  );
}
