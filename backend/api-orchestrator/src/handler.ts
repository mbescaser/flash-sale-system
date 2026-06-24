import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import { api } from './routes';

export const main = async (event: APIGatewayProxyEvent, context: Context): Promise<APIGatewayProxyResult> => {
  return await api.run(event, context);
};
