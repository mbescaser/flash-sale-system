import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePurchaseStatus } from '@/features/flash-sales/api/hooks';
import type { FlashSaleProduct as FlashSaleProductType } from '@/features/flash-sales/types';

function formatPrice(value: string) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value));
}

type FlashSaleProductProps = {
  flashSaleId: string
  product: FlashSaleProductType
  userIdentifier: string
  isPurchasing: boolean
  showBuyButton: boolean
  onPurchase: (productId: string) => void
  onMissingUserIdentifier: () => void
}

export function FlashSaleProduct({
  flashSaleId,
  product,
  userIdentifier,
  isPurchasing,
  showBuyButton,
  onPurchase,
  onMissingUserIdentifier,
}: FlashSaleProductProps) {
  const trimmedUserIdentifier = userIdentifier.trim();
  const shouldCheckPurchaseStatus =
    showBuyButton && Boolean(trimmedUserIdentifier);
  const { data: purchaseStatus, isPending: isPurchaseStatusPending } =
    usePurchaseStatus(
      {
        flashSaleId,
        productId: product.id,
        userIdentifier: trimmedUserIdentifier,
      },
      { enabled: shouldCheckPurchaseStatus },
    );

  const isOutOfStock = product.quantity <= 0;
  const hasPurchased = purchaseStatus?.purchased === true;
  const isCheckingPurchaseStatus =
    shouldCheckPurchaseStatus &&
    isPurchaseStatusPending &&
    purchaseStatus === undefined;

  const handleBuy = () => {
    if (!userIdentifier.trim()) {
      onMissingUserIdentifier();
      return;
    }

    onPurchase(product.id);
  };

  return (
    <div className="flex gap-4 py-4">
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          className="size-50 rounded-md object-cover"
        />
      ) : (
        <div className="bg-muted text-muted-foreground flex size-20 items-center justify-center rounded-md text-xs">
          No image
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="space-y-1">
          <p className="font-medium">{product.name}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">
              {formatPrice(product.salesPrice)}
            </span>
            <span className="text-muted-foreground line-through">
              {formatPrice(product.unitPrice)}
            </span>
            <Badge variant="secondary">{product.quantity} left</Badge>
          </div>
        </div>

        {showBuyButton && (
          <Button
            className="w-fit"
            variant={hasPurchased ? 'outline' : 'default'}
            disabled={
              isOutOfStock ||
              isPurchasing ||
              hasPurchased ||
              isCheckingPurchaseStatus
            }
            onClick={handleBuy}
          >
            {isPurchasing
              ? 'Purchasing…'
              : hasPurchased
                ? 'Already purchased'
                : isCheckingPurchaseStatus
                  ? 'Checking…'
                  : isOutOfStock
                    ? 'Sold out'
                    : 'Buy Now'}
          </Button>
        )}
      </div>
    </div>
  );
}
