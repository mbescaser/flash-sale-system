export class PersistenceError extends Error {
  constructor(readonly message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'PersistenceError';
  }
}
