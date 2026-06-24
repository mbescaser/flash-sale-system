import createAPI, { NextFunction, Request, Response } from 'lambda-api';
import { invokeLambda } from './shared/aws/lambda';
import { FlashSale, FlashSaleWithProducts, LambdaResponse } from './types';
import { API_BASE, RESPONSE_STATUS, SERVICE_ERROR_CODES, SERVICE_ERROR_NAMES, SERVICE_FUNCTION_NAME } from './constants';

export const api = createAPI({ base: API_BASE });

api.use((_req: Request, res: Response, next: NextFunction) => {
  res.cors({ origin: '*' });
  next();
});

api.options('/*', (_req: Request, res: Response) => {
  res.cors({ origin: '*' }).send({});
});

const encodeBase64Url = (id: string) => Buffer.from(id).toString('base64url');
const decodeBase64Url = (id: string) => Buffer.from(id, 'base64url').toString('utf-8');

api.get('/flash-sales', async (_req: Request, res: Response) => {
  try {
    const payload = await invokeLambda<LambdaResponse<FlashSale[]>>(SERVICE_FUNCTION_NAME, {
      action: 'get-flash-sales',
    });

    if (payload.status === RESPONSE_STATUS.SUCCESS) {
      return res.status(200).json(
        payload.data.map((item) => ({ ...item, id: encodeBase64Url(String(item.id)) })),
      );
    }

    return res.status(500).json({ message: payload.message });
  } catch (error) {
    console.error(error);

    return res.status(500).json({ message: 'Something went wrong, please try again later.' });
  }
});

api.get('/flash-sales/:id', async (req: Request, res: Response) => {
  if (!req.params?.id) {
    return res.status(404).json({ message: 'Flash sale not found' });
  }

  try {
    const id = decodeBase64Url(req.params.id);
    const payload = await invokeLambda<LambdaResponse<FlashSaleWithProducts>>(SERVICE_FUNCTION_NAME, {
      action: 'get-flash-sale',
      body: {
        id,
      },
    });

    if (payload.status === RESPONSE_STATUS.SUCCESS) {
      return res.status(200).json({
        ...payload.data,
        id: encodeBase64Url(String(payload.data.id)),
        products: payload.data.products.map((product) => ({
          ...product,
          id: encodeBase64Url(String(product.id)),
        })),
      });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.VALIDATION_ERROR) {
      return res.status(400).json({ message: payload.message, errors: payload.errors });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.SERVICE_ERROR) {
      if (payload.code === SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND) {
        return res.status(404).json({ message: payload.message });
      }
    }

    return res.status(500).json({ message: payload.message });
  } catch (error) {
    console.error(error);

    return res.status(500).json({ message: 'Something went wrong, please try again later.' });
  }
});

api.get('/flash-sales/:id/purchase-status', async (req: Request, res: Response) => {
  if (!req.params?.id) {
    return res.status(404).json({ message: 'Flash sale not found' });
  }

  const userIdentifier = req.query?.userIdentifier;
  const productId = req.query?.productId;

  if (!userIdentifier || !productId) {
    return res.status(400).json({ message: 'userIdentifier and productId are required' });
  }

  try {
    const flashSaleId = decodeBase64Url(req.params.id);
    const payload = await invokeLambda<LambdaResponse<{ purchased: boolean }>>(SERVICE_FUNCTION_NAME, {
      action: 'get-purchase-status',
      body: {
        flashSaleId,
        productId: decodeBase64Url(String(productId)),
        userIdentifier: String(userIdentifier),
      },
    });

    if (payload.status === RESPONSE_STATUS.SUCCESS) {
      return res.status(200).json(payload.data);
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.VALIDATION_ERROR) {
      return res.status(400).json({ message: payload.message, errors: payload.errors });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.SERVICE_ERROR) {
      switch (payload.code) {
        case SERVICE_ERROR_CODES.PRODUCT_NOT_FOUND:
        case SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND:
          return res.status(404).json({ message: payload.message });
        case SERVICE_ERROR_CODES.PRODUCT_NOT_IN_FLASH_SALE:
          return res.status(400).json({ message: payload.message });
      }
    }

    return res.status(500).json({ message: payload.message });
  } catch (error) {
    console.error(error);

    return res.status(500).json({ message: 'Something went wrong, please try again later.' });
  }
});

api.put('/flash-sales/:id', async (req: Request, res: Response) => {
  if (!req.params?.id) {
    return res.status(404).json({ message: 'Flash sale not found' });
  }

  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json({ message: 'Body is required' });
  }

  try {
    const id = decodeBase64Url(req.params.id);
    const payload = await invokeLambda<LambdaResponse<FlashSale>>(SERVICE_FUNCTION_NAME, {
      action: 'update-flash-sale',
      body: {
        id,
        ...req.body,
      },
    });

    if (payload.status === RESPONSE_STATUS.SUCCESS) {
      return res.status(200).json({
        ...payload.data,
        id: encodeBase64Url(String(payload.data.id)),
      });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.VALIDATION_ERROR) {
      return res.status(400).json({ message: payload.message, errors: payload.errors });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.SERVICE_ERROR) {
      if (payload.code === SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND) {
        return res.status(404).json({ message: payload.message });
      }
    }

    return res.status(500).json({ message: payload.message });
  } catch (error) {
    console.error(error);

    return res.status(500).json({ message: 'Something went wrong, please try again later.' });
  }
});

api.post('/purchase', async (req: Request, res: Response) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json({ message: 'Body is required' });
  }

  try {
    const parsedBody = {
      ...req.body,
      flashSaleId: decodeBase64Url(req.body.flashSaleId ?? ''),
      productId: decodeBase64Url(req.body.productId ?? ''),
    };

    const payload = await invokeLambda<LambdaResponse>(SERVICE_FUNCTION_NAME, {
      action: 'purchase-product',
      body: parsedBody,
    });

    if (payload.status === RESPONSE_STATUS.SUCCESS) {
      return res.status(200).json({ message: 'Purchase successful' });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.VALIDATION_ERROR) {
      return res.status(400).json({ message: payload.message, errors: payload.errors });
    }

    if (payload.status === RESPONSE_STATUS.ERROR && payload.name === SERVICE_ERROR_NAMES.SERVICE_ERROR) {
      switch (payload.code) {
        case SERVICE_ERROR_CODES.PRODUCT_NOT_FOUND:
        case SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND:
          return res.status(404).json({ message: payload.message });
        case SERVICE_ERROR_CODES.PRODUCT_NOT_IN_FLASH_SALE:
        case SERVICE_ERROR_CODES.FLASH_SALE_UPCOMING:
        case SERVICE_ERROR_CODES.FLASH_SALE_ENDED:
        case SERVICE_ERROR_CODES.USER_ALREADY_PURCHASED:
        case SERVICE_ERROR_CODES.PRODUCT_OUT_OF_STOCK:
          return res.status(400).json({ message: payload.message });
      }
    }

    return res.status(500).json({ message: payload.message });
  } catch (error) {
    console.error(error);

    return res.status(500).json({ message: 'Something went wrong, please try again later.' });
  }
});
