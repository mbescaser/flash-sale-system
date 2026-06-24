import { QueryClientProvider } from '@tanstack/react-query';

import { Toaster } from '@/components/ui/sonner';
import { FlashSaleHome } from '@/features/flash-sales/components/flash-sale-home';
import { queryClient } from '@/lib/query-client';

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <FlashSaleHome />
      <Toaster position="top-right" />
    </QueryClientProvider>
  );
}

export default App;
