import { Zap } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

import { FlashSaleProducts } from './flash-sale-products';

export function FlashSaleHome() {
  return (
    <div className="min-h-svh bg-background">
      <main className="flex min-h-svh flex-col items-center justify-center gap-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Badge variant="secondary" className="gap-1">
            <Zap className="size-3" />
            Flash Sale
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight">
            Flash Sale System
          </h1>
        </div>

        <FlashSaleProducts />
      </main>
    </div>
  );
}
