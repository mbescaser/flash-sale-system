import { RESPONSE_STATUS, SERVICE_ERROR_NAMES } from "./constants";

export type LambdaResponse<T = void> = (T extends undefined | void ? {
  status: typeof RESPONSE_STATUS.SUCCESS;
} : {
  status: typeof RESPONSE_STATUS.SUCCESS;
  data: T;
}) | {
  status: typeof RESPONSE_STATUS.ERROR;
  message: string;
  name: typeof SERVICE_ERROR_NAMES.VALIDATION_ERROR;
  errors: Record<string, string[]>;
} | {
  status: typeof RESPONSE_STATUS.ERROR;
  message: string;
  name: typeof SERVICE_ERROR_NAMES.SERVICE_ERROR;
  code: string;
} | {
  status: typeof RESPONSE_STATUS.ERROR;
  message: string;
  name: undefined;
};

export type FlashSale = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  createdAt: Date;
  status: 'upcoming' | 'active' | 'ended';
}

export type FlashSaleWithProducts = {
  id: string;
  createdAt: Date;
  startsAt: Date;
  endsAt: Date;
  status: 'upcoming' | 'active' | 'ended';
  products: {
    id: string;
    name: string;
    unitPrice: string;
    salesPrice: string;
    imageUrl: string;
    quantity: number;
  }[];
}
