import {
  SetMetadata,
  UseGuards,
  UseInterceptors,
  applyDecorators,
  type Type,
} from '@nestjs/common';
import { CorporateKeysGuard } from './corporate-keys.guard';
import { DataEncryptionInterceptor } from './data-encryption.interceptor';

export function UseDataEncryption(
  decryptionClass: Type<unknown>,
  encryptionClass: Type<unknown>,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    UseGuards(CorporateKeysGuard),
    SetMetadata('decryptionClass', decryptionClass),
    SetMetadata('encryptionClass', encryptionClass),
    UseInterceptors(DataEncryptionInterceptor),
  );
}
