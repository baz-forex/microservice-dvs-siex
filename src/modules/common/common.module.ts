import { CryptoModule } from '@gs/crypto';
import { HealthModule } from '@gs/health';
import { ProxyModule } from '@gs/proxy';
import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';
import { CacheService } from '../../common/cache.service';
import { CorporateKeysGuard } from '../../common/corporate-keys.guard';
import { DataEncryptionInterceptor } from '../../common/data-encryption.interceptor';

@Global()
@Module({
  imports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule
  ],
  controllers: [],
  providers: [CacheService, CorporateKeysGuard, DataEncryptionInterceptor],
  exports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule,
    CacheService,
    CorporateKeysGuard,
    DataEncryptionInterceptor
  ]
})
export class CommonModule {}
