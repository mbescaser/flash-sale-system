export class ValidationError extends Error {
  errors: Record<string, string[]>;

  constructor(message: string, errors: Record<string, string[]>) {
    super(message);

    this.errors = errors;
    this.name = 'ValidationError';
  }
}
