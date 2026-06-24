import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';

export const lambdaClient = new LambdaClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
});

export const invokeLambda = async <T = unknown>(functionName: string, payload: Record<string, unknown>): Promise<T> => {
  const command = new InvokeCommand({
    FunctionName: functionName,
    Payload: JSON.stringify(payload),
  });
  const response = await lambdaClient.send(command);

  return JSON.parse(Buffer.from(response.Payload ?? '').toString('utf-8')) as T;
};
