import { updateFlashSaleSchema } from '@/features/flash-sales/validations/update-flash-sale.validation';

describe('updateFlashSaleSchema', () => {
  describe('valid inputs', () => {
    it('should validate update with startsAt and endsAt', () => {
      const validInput = {
        id: '1',
        startsAt: '2024-06-01T12:00:00Z',
        endsAt: '2024-06-01T13:00:00Z',
      };
      const result = updateFlashSaleSchema.safeParse(validInput);

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.id).toBe('1');
        expect(result.data.startsAt).toEqual(new Date('2024-06-01T12:00:00Z'));
        expect(result.data.endsAt).toEqual(new Date('2024-06-01T13:00:00Z'));
      }
    });

    it('should reject when startsAt equals endsAt', () => {
      const invalidInput = {
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T12:00:00Z'),
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues[0].message).toBe('endsAt must be after startsAt');
        expect(result.error.issues[0].path).toEqual(['endsAt']);
      }
    });
  });

  describe('invalid inputs', () => {
    it('should reject empty string id', () => {
      const invalidInput = {
        id: '',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T13:00:00Z'),
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('id'))).toBe(true);
      }
    });

    it('should reject missing startsAt', () => {
      const invalidInput = {
        id: '1',
        endsAt: new Date('2024-06-01T13:00:00Z'),
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('startsAt'))).toBe(true);
      }
    });

    it('should reject missing endsAt', () => {
      const invalidInput = {
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('endsAt'))).toBe(true);
      }
    });

    it('should reject invalid startsAt value', () => {
      const invalidInput = {
        id: '1',
        startsAt: 'not-a-date',
        endsAt: new Date('2024-06-01T13:00:00Z'),
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('startsAt'))).toBe(true);
      }
    });

    it('should reject invalid endsAt value', () => {
      const invalidInput = {
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: 'not-a-date',
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('endsAt'))).toBe(true);
      }
    });

    it('should reject when startsAt is after endsAt', () => {
      const invalidInput = {
        id: '1',
        startsAt: '2024-06-01T14:00:00Z',
        endsAt: '2024-06-01T12:00:00Z',
      };
      const result = updateFlashSaleSchema.safeParse(invalidInput);

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toHaveLength(1);
        expect(result.error.issues[0].message).toBe('endsAt must be after startsAt');
        expect(result.error.issues[0].path).toEqual(['endsAt']);
      }
    });
  });
});
