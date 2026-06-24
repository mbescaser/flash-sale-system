import { getFlashSaleSchema } from '@/features/flash-sales/validations/get-flash-sale.validation';

describe('getFlashSaleSchema', () => {
  describe('valid inputs', () => {
    it('should validate a valid flash sale ID string', () => {
      const validInput = { id: '123' };
      const result = getFlashSaleSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual(validInput);
      }
    });

    it('should validate a single character flash sale ID', () => {
      const validInput = { id: '1' };
      const result = getFlashSaleSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual(validInput);
      }
    });

    it('should coerce numeric id to string', () => {
      const validInput = { id: 123 };
      const result = getFlashSaleSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual({ id: '123' });
      }
    });

    it('should accept whitespace-only string id', () => {
      const validInput = { id: '   ' };
      const result = getFlashSaleSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual(validInput);
      }
    });
  });

  describe('invalid inputs', () => {
    it('should reject empty string flash sale ID', () => {
      const invalidInput = { id: '' };
      const result = getFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toHaveLength(1);
        expect(result.error.issues[0].code).toBe('too_small');
        expect(result.error.issues[0].path).toEqual(['id']);
      }
    });
  });
});
