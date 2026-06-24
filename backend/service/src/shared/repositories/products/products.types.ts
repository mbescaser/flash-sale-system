import { CamelCasedPropertiesDeep } from 'type-fest';
import { Selectable } from 'kysely';

import { Products } from '@/shared/database/database-generated.types';

export type Product = CamelCasedPropertiesDeep<Selectable<Products>>;
