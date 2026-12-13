import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

export class Valida<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: z.ZodType<T>) {}
  transform(valor: unknown): T {
    const r = this.esquema.safeParse(valor);
    if (!r.success) throw new BadRequestException(z.flattenError(r.error));
    return r.data;
  }
}

/** El OpenAPI sale de los mismos esquemas que validan (ADR-008). */
export const openapi = (esquema: z.ZodType) => z.toJSONSchema(esquema, { target: 'openapi-3.0' }) as object;
