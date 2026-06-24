import { getPurchaseStatusSchema } from '@/features/purchases/validations/get-purchase-status.validation';

describe('getPurchaseStatusSchema', () => {
  describe('valid inputs', () => {
    it('should validate purchase status input with string ids', () => {
      const validInput = {
        flashSaleId: '1',
        productId: '2',
        userIdentifier: 'user-1',
      };
      const result = getPurchaseStatusSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual(validInput);
      }
    });

    it('should coerce numeric ids to strings', () => {
      const validInput = {
        flashSaleId: 1,
        productId: 2,
        userIdentifier: 'user-1',
      };
      const result = getPurchaseStatusSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.flashSaleId).toBe('1');
        expect(result.data.productId).toBe('2');
        expect(result.data.userIdentifier).toBe('user-1');
      }
    });
  });

  describe('invalid inputs', () => {
    it('should reject empty flashSaleId', () => {
      const invalidInput = {
        flashSaleId: '',
        productId: '2',
        userIdentifier: 'user-1',
      };
      const result = getPurchaseStatusSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('flashSaleId'))).toBe(true);
      }
    });

    it('should reject empty productId', () => {
      const invalidInput = {
        flashSaleId: '1',
        productId: '',
        userIdentifier: 'user-1',
      };
      const result = getPurchaseStatusSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('productId'))).toBe(true);
      }
    });

    it('should reject empty userIdentifier', () => {
      const invalidInput = {
        flashSaleId: '1',
        productId: '2',
        userIdentifier: '',
      };
      const result = getPurchaseStatusSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('userIdentifier'))).toBe(true);
      }
    });
  });
});
