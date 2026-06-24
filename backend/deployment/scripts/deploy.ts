import { readFileSync } from 'fs';
import { join } from 'path';
import {
  AddPermissionCommand,
  CreateFunctionCommand,
  GetFunctionCommand,
  LambdaClient,
  RemovePermissionCommand,
  UpdateFunctionCodeCommand,
  UpdateFunctionConfigurationCommand,
  waitUntilFunctionActiveV2,
  waitUntilFunctionUpdatedV2,
  type Runtime,
} from '@aws-sdk/client-lambda';
import {
  APIGatewayClient,
  CreateDeploymentCommand,
  CreateResourceCommand,
  CreateRestApiCommand,
  GetResourcesCommand,
  GetRestApisCommand,
  PutIntegrationCommand,
  PutMethodCommand,
} from '@aws-sdk/client-api-gateway';

const endpoint = requiredEnvironment('AWS_ENDPOINT_URL');
const region = process.env.AWS_REGION ?? 'us-east-1';
const accountId = '000000000000';
const orchestratorFunctionName =
  process.env.ORCHESTRATOR_FUNCTION_NAME ?? 'api-orchestrator';
const serviceFunctionName =
  process.env.SERVICE_FUNCTION_NAME ?? 'service';
const apiName = process.env.API_NAME ?? 'local-api';
const apiStage = process.env.API_STAGE ?? 'local';
const apiPath = process.env.API_PATH ?? 'api';
const apiCustomId = process.env.API_CUSTOM_ID ?? 'localapi';
const localstackPublicHost =
  process.env.LOCALSTACK_PUBLIC_HOST ?? 'localhost.localstack.cloud:4566';
const runtime =
  (process.env.LAMBDA_RUNTIME ?? 'nodejs24.x') as Runtime;
const lambdaHandler = 'handler.main';
const artifactsDir = join(__dirname, '..', 'artifacts');

assertLocalEndpoint(endpoint);

const clientConfig = {
  endpoint,
  region,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'test',
  },
};

const lambdaClient = new LambdaClient(clientConfig);
const apiGatewayClient = new APIGatewayClient(clientConfig);

async function main(): Promise<void> {
  await Promise.all([
    deployLambda({
      name: serviceFunctionName,
      zipPath: join(artifactsDir, 'service.zip'),
      environment: {
        DATABASE_HOST: process.env.DATABASE_HOST ?? 'postgres',
        DATABASE_PORT: process.env.DATABASE_PORT ?? '5432',
        DATABASE_USERNAME: process.env.DATABASE_USERNAME ?? 'app',
        DATABASE_PASSWORD: process.env.DATABASE_PASSWORD ?? 'app',
        DATABASE_NAME: process.env.DATABASE_NAME ?? 'app',
        REDIS_URL:
          process.env.REDIS_URL ?? 'redis://redis:6379',
      },
    }),
    deployLambda({
      name: orchestratorFunctionName,
      zipPath: join(artifactsDir, 'api-orchestrator.zip'),
      environment: {
        API_PATH: apiPath,
        API_STAGE: apiStage,
        SERVICE_FUNCTION_NAME: serviceFunctionName,
      },
    }),
  ]);

  const apiId = await findOrCreateRestApi(apiName);
  const rootId = await getRootResourceId(apiId);
  const apiResourceId = await findOrCreateResource(
    apiId,
    rootId,
    apiPath,
  );

  await ensureApiRoute(
    apiId,
    apiResourceId,
    orchestratorFunctionName,
  );

  const proxyResourceId = await findOrCreateResource(
    apiId,
    apiResourceId,
    '{proxy+}',
  );

  await ensureApiRoute(
    apiId,
    proxyResourceId,
    orchestratorFunctionName,
  );

  await replaceInvokePermission(
    apiId,
    orchestratorFunctionName,
  );

  await apiGatewayClient.send(
    new CreateDeploymentCommand({
      restApiId: apiId,
      stageName: apiStage,
      description: `Local deployment ${new Date().toISOString()}`,
    }),
  );

  const publicUrl =
    `http://${apiCustomId}.execute-api.${localstackPublicHost}` +
    `/${apiStage}/${apiPath}`;

  if (apiId !== apiCustomId) {
    console.warn(
      `API ID (${apiId}) does not match API_CUSTOM_ID (${apiCustomId}). ` +
        'The frontend URL assumes a custom ID. Run a full teardown and redeploy.',
    );
  }

  console.log('\nDeployment completed.');
  console.log(`API ID: ${apiId}`);
  console.log(`API URL: ${publicUrl}`);
}

interface LambdaDeployment {
  name: string;
  zipPath: string;
  environment?: Record<string, string>;
}

async function deployLambda({
  name,
  zipPath,
  environment = {},
}: LambdaDeployment): Promise<void> {
  const zipFile = readFileSync(zipPath);
  const exists = await lambdaExists(name);

  if (!exists) {
    console.log(`Creating Lambda: ${name}`);

    await lambdaClient.send(
      new CreateFunctionCommand({
        FunctionName: name,
        Runtime: runtime,
        Handler: lambdaHandler,
        Role: `arn:aws:iam::${accountId}:role/lambda-role`,
        Code: {
          ZipFile: zipFile,
        },
        Timeout: 30,
        MemorySize: 256,
        Environment: {
          Variables: environment,
        },
      }),
    );

    await waitUntilFunctionActiveV2(
      {
        client: lambdaClient,
        maxWaitTime: 60,
      },
      {
        FunctionName: name,
      },
    );

    return;
  }

  console.log(`Updating Lambda code: ${name}`);

  await lambdaClient.send(
    new UpdateFunctionCodeCommand({
      FunctionName: name,
      ZipFile: zipFile,
    }),
  );

  await waitUntilFunctionUpdatedV2(
    {
      client: lambdaClient,
      maxWaitTime: 60,
    },
    {
      FunctionName: name,
    },
  );

  console.log(`Updating Lambda configuration: ${name}`);

  await lambdaClient.send(
    new UpdateFunctionConfigurationCommand({
      FunctionName: name,
      Runtime: runtime,
      Handler: lambdaHandler,
      Role: `arn:aws:iam::${accountId}:role/lambda-role`,
      Timeout: 30,
      MemorySize: 256,
      Environment: {
        Variables: environment,
      },
    }),
  );

  await waitUntilFunctionUpdatedV2(
    {
      client: lambdaClient,
      maxWaitTime: 60,
    },
    {
      FunctionName: name,
    },
  );
}

async function lambdaExists(name: string): Promise<boolean> {
  try {
    await lambdaClient.send(
      new GetFunctionCommand({
        FunctionName: name,
      }),
    );

    return true;
  } catch (error) {
    if (getErrorName(error) === 'ResourceNotFoundException') {
      return false;
    }

    throw error;
  }
}

async function findOrCreateRestApi(
  name: string,
): Promise<string> {
  const response = await apiGatewayClient.send(
    new GetRestApisCommand({
      limit: 500,
    }),
  );

  const existingByCustomId = response.items?.find(
    item => item.id === apiCustomId,
  );

  if (existingByCustomId?.id) {
    console.log(`Using existing API Gateway: ${existingByCustomId.id}`);
    return existingByCustomId.id;
  }

  const created = await apiGatewayClient.send(
    new CreateRestApiCommand({
      name,
      description: 'LocalStack REST API',
      endpointConfiguration: {
        types: ['REGIONAL'],
      },
      tags: {
        _custom_id_: apiCustomId,
      },
    }),
  );

  if (!created.id) {
    throw new Error('API Gateway did not return an API ID');
  }

  console.log(`Created API Gateway: ${created.id}`);
  return created.id;
}

async function getRootResourceId(
  apiId: string,
): Promise<string> {
  const response = await apiGatewayClient.send(
    new GetResourcesCommand({
      restApiId: apiId,
      limit: 500,
    }),
  );

  const root = response.items?.find(
    resource => resource.path === '/',
  );

  if (!root?.id) {
    throw new Error(`Root resource not found for API ${apiId}`);
  }

  return root.id;
}

async function findOrCreateResource(
  apiId: string,
  rootId: string,
  pathPart: string,
): Promise<string> {
  const response = await apiGatewayClient.send(
    new GetResourcesCommand({
      restApiId: apiId,
      limit: 500,
    }),
  );

  const existing = response.items?.find(
    resource =>
      resource.parentId === rootId &&
      resource.pathPart === pathPart,
  );

  if (existing?.id) {
    return existing.id;
  }

  const created = await apiGatewayClient.send(
    new CreateResourceCommand({
      restApiId: apiId,
      parentId: rootId,
      pathPart,
    }),
  );

  if (!created.id) {
    throw new Error(`Could not create /${pathPart}`);
  }

  return created.id;
}

async function ensureApiRoute(
  apiId: string,
  resourceId: string,
  functionName: string,
): Promise<void> {
  await ensureMethod(apiId, resourceId, 'ANY');
  await ensureLambdaIntegration(apiId, resourceId, functionName);
}

async function ensureMethod(
  apiId: string,
  resourceId: string,
  method: string,
): Promise<void> {
  const resources = await apiGatewayClient.send(
    new GetResourcesCommand({
      restApiId: apiId,
      limit: 500,
    }),
  );

  const resource = resources.items?.find(
    item => item.id === resourceId,
  );

  if (resource?.resourceMethods?.[method]) {
    return;
  }

  await apiGatewayClient.send(
    new PutMethodCommand({
      restApiId: apiId,
      resourceId,
      httpMethod: method,
      authorizationType: 'NONE',
      apiKeyRequired: false,
    }),
  );
}

async function ensureLambdaIntegration(
  apiId: string,
  resourceId: string,
  functionName: string,
): Promise<void> {
  const functionArn =
    `arn:aws:lambda:${region}:${accountId}:` +
    `function:${functionName}`;

  const integrationUri =
    `arn:aws:apigateway:${region}:lambda:path/2015-03-31/` +
    `functions/${functionArn}/invocations`;

  await apiGatewayClient.send(
    new PutIntegrationCommand({
      restApiId: apiId,
      resourceId,
      httpMethod: 'ANY',
      type: 'AWS_PROXY',
      integrationHttpMethod: 'POST',
      uri: integrationUri,
    }),
  );
}

async function replaceInvokePermission(
  apiId: string,
  functionName: string,
): Promise<void> {
  const statementId = 'local-api-gateway-invoke';

  try {
    await lambdaClient.send(
      new RemovePermissionCommand({
        FunctionName: functionName,
        StatementId: statementId,
      }),
    );
  } catch (error) {
    if (getErrorName(error) !== 'ResourceNotFoundException') {
      throw error;
    }
  }

  await lambdaClient.send(
    new AddPermissionCommand({
      FunctionName: functionName,
      StatementId: statementId,
      Action: 'lambda:InvokeFunction',
      Principal: 'apigateway.amazonaws.com',
      SourceArn:
        `arn:aws:execute-api:${region}:${accountId}:` +
        `${apiId}/*/*/*`,
    }),
  );
}

function requiredEnvironment(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
}

function assertLocalEndpoint(value: string): void {
  const hostname = new URL(value).hostname;

  const allowedHosts = new Set([
    'localstack',
    'localhost',
    '127.0.0.1',
  ]);

  if (
    !allowedHosts.has(hostname) &&
    !hostname.endsWith('.localstack.cloud')
  ) {
    throw new Error(
      `Refusing deployment to non-LocalStack endpoint: ${value}`,
    );
  }
}

function getErrorName(error: unknown): string | undefined {
  return error instanceof Error ? error.name : undefined;
}

main().catch(error => {
  console.error('Deployment failed:', error);
  process.exitCode = 1;
});
