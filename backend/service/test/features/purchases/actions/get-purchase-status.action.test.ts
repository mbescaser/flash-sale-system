import { Test, TestingModule } from '@nestjs/testing';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { GetPurchaseStatusAction } from '@/features/purchases/actions/get-purchase-status.action';
import { GetPurchaseStatusUseCase } from '@/features/purchases/usecases/get-purchase-status.usecase';
import { GetPurchaseStatusEvent } from '@/features/purchases/purchases.types';

describe('GetPurchaseStatusAction', () => {
  let action: GetPurchaseStatusAction;
  let useCase: jest.Mocked<GetPurchaseStatusUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPurchaseStatusAction,
        {
          provide: GetPurchaseStatusUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    action = module.get(GetPurchaseStatusAction);
    useCase = module.get(GetPurchaseStatusUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handle', () => {
    it('should return success response with purchase status', async () => {
      const event = {
        body: {
          flashSaleId: '1',
          productId: '2',
          userIdentifier: 'user-1',
        },
      } as GetPurchaseStatusEvent;

      useCase.execute.mockResolvedValue({ purchased: true });

      const result = await action.handle(event);

      expect(Response.success({ purchased: true })).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith({
        flashSaleId: '1',
        productId: '2',
        userIdentifier: 'user-1',
      });
    });

    it('should propagate use case errors', async () => {
      const event = {
        body: {
          flashSaleId: '1',
          productId: '2',
          userIdentifier: 'user-1',
        },
      } as GetPurchaseStatusEvent;

      useCase.execute.mockRejectedValue(new Error('Flash sale not found'));

      await expect(action.handle(event)).rejects.toThrow('Flash sale not found');
      expect(useCase.execute).toHaveBeenCalledWith(event.body);
    });
  });
});
