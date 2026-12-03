import { CryptoModule } from '@gs/crypto';
import { HealthModule } from '@gs/health';
import { ProxyModule } from '@gs/proxy';
import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';
import { CacheService } from '../../common/cache.service';
import { CorporateKeysGuard } from '../../common/corporate-keys.guard';
import { DataEncryptionInterceptor } from '../../common/data-encryption.interceptor';
import { MetricsSink } from '../../common/metrics';

@Global()
@Module({
  imports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule
  ],
  controllers: [],
  providers: [CacheService, CorporateKeysGuard, DataEncryptionInterceptor, MetricsSink],
  exports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule,
    CacheService,
    CorporateKeysGuard,
    DataEncryptionInterceptor,
    MetricsSink
  ]
})
export class CommonModule {}
