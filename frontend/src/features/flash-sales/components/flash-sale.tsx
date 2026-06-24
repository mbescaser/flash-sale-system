import { Fragment, useState } from 'react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useFlashSale } from '@/features/flash-sales/api/hooks';
import type { PurchaseInput } from '@/features/flash-sales/api/api';
import {
  flashSaleStatusBadgeClassNames,
  flashSaleStatusLabels,
} from '@/features/flash-sales/utils/flash-sale-status';
import { useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { FlashSaleCountdown } from './flash-sale-countdown';
import { FlashSaleDates } from './flash-sale-dates';
import { FlashSaleProduct } from './flash-sale-product';
import { flashSaleKeys } from '../api/query-keys';

type FlashSaleProps = {
  flashSaleId: string
  userIdentifier: string
  purchase: UseMutationResult<{ message: string }, Error, PurchaseInput, unknown>
  onPurchase: (flashSaleId: string, productId: string) => void
  onMissingUserIdentifier: () => void
}

export function FlashSale({
  flashSaleId,
  userIdentifier,
  purchase,
  onPurchase,
  onMissingUserIdentifier,
}: FlashSaleProps) {
  const [isEditingDates, setIsEditingDates] = useState(false);
  const queryClient = useQueryClient();
  const {
    data: flashSale,
    isPending,
    isError,
  } = useFlashSale(flashSaleId);

  if (isPending) {
    return (
      <Card className="gap-0 py-0">
        <CardContent className="text-muted-foreground px-6 py-6 text-sm">
          Loading flash sale…
        </CardContent>
      </Card>
    );
  }

  if (isError || !flashSale) {
    return (
      <Card className="gap-0 py-0">
        <CardContent className="text-muted-foreground px-6 py-6 text-sm">
          Could not load this flash sale.
        </CardContent>
      </Card>
    );
  }

  const status = flashSale.status;
  const isEnded = status === 'ended';
  const canPurchase = status === 'active';
  const products = flashSale.products;

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-border border-b py-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CardTitle>Flash Sale</CardTitle>
            <Badge className={flashSaleStatusBadgeClassNames[status]}>
              {flashSaleStatusLabels[status]}
            </Badge>
          </div>
          {!isEditingDates && (
            <FlashSaleCountdown
              status={status}
              startsAt={flashSale.startsAt}
              endsAt={flashSale.endsAt}
              onExpire={() => {
                queryClient.invalidateQueries({ queryKey: flashSaleKeys.all });
                queryClient.invalidateQueries({ queryKey: flashSaleKeys.detail(flashSaleId) });
              }}
            />
          )}
        </div>
        <FlashSaleDates
          flashSale={flashSale}
          isPurchasePending={purchase.isPending}
          onEditingChange={setIsEditingDates}
        />
      </CardHeader>
      {!isEditingDates && (
      <CardContent className="px-6 py-0">
        {isEnded && (
          <p className="text-muted-foreground py-4 text-sm">
            This flash sale has ended.
          </p>
        )}

        {!isEnded && products.length === 0 && (
          <p className="text-muted-foreground py-4 text-sm">
            No products in this flash sale yet.
          </p>
        )}

        {!isEnded &&
          products.map((product, index) => (
            <Fragment key={product.id}>
              <FlashSaleProduct
                flashSaleId={flashSaleId}
                product={product}
                userIdentifier={userIdentifier}
                showBuyButton={canPurchase}
                isPurchasing={
                  purchase.isPending &&
                  purchase.variables?.flashSaleId === flashSaleId &&
                  purchase.variables?.productId === product.id
                }
                onPurchase={(productId) => onPurchase(flashSaleId, productId)}
                onMissingUserIdentifier={onMissingUserIdentifier}
              />
              {index < products.length - 1 && (
                <div className="border-border border-b" />
              )}
            </Fragment>
          ))}
      </CardContent>
      )}
    </Card>
  );
}
