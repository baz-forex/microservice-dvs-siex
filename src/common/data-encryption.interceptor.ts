import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { EncryptionInterceptorV2 } from '@gs/crypto';
import { map } from 'rxjs';

const RAW_RESULT_KEY = '__siexRawResult';

@Injectable()
export class DataEncryptionInterceptor implements NestInterceptor {
  constructor(
    private readonly encryptionInterceptor: EncryptionInterceptorV2,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const delegateNext: CallHandler = {
      handle: () => next.handle().pipe(
        map(result => this.isPortalResponse(result) || Buffer.isBuffer(result)
          ? result
          : { [RAW_RESULT_KEY]: result }),
      ),
    };
    const encrypted = await this.encryptionInterceptor.intercept(context, delegateNext);
    return encrypted.pipe(map(result => this.unwrapRawResult(result)));
  }

  private isPortalResponse(value: unknown): boolean {
    if (typeof value !== 'object' || value === null) return false;
    const response = value as Record<string, unknown>;
    return typeof response.codigo === 'string'
      && typeof response.mensaje === 'string'
      && typeof response.folio === 'string';
  }

  private unwrapRawResult(value: unknown): unknown {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
    const result = value as Record<string, unknown>;
    return RAW_RESULT_KEY in result ? result[RAW_RESULT_KEY] : value;
  }
}
