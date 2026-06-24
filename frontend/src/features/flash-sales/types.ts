export type FlashSaleStatus = 'upcoming' | 'active' | 'ended'

export type FlashSale = {
  id: string
  startsAt: string
  endsAt: string
  createdAt: string
  status: FlashSaleStatus
}

export type FlashSaleProduct = {
  id: string
  name: string
  unitPrice: string
  salesPrice: string
  imageUrl: string
  quantity: number
}

export type FlashSaleWithProducts = FlashSale & {
  products: FlashSaleProduct[]
}
