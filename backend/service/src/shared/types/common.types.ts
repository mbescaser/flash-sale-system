export interface UseCaseExecutor {
  execute(input: any): Promise<any>;
}
