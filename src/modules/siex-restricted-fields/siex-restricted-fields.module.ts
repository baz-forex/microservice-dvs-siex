import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import type { AppConfig } from '../../config/config';
import {
  AddRestrictionsUseCase,
  ExportRestrictedFieldsUseCase,
  GetFieldRestrictionsUseCase,
  ListRestrictionRulesUseCase,
  ListRestrictedFieldsUseCase,
  RemoveRestrictionsUseCase,
  type AuditPort,
  type RestrictedFieldsRepository,
} from './application';
import {
  MongoRestrictedFieldsRepository,
  RestrictedFieldsAuditAdapter,
  RestrictedFieldsXlsxExporter,
  type SiexPersistenceOptions,
} from './infrastructure';
import {
  ADD_RESTRICTIONS,
  EXPORT_RESTRICTED_FIELDS,
  GET_FIELD_RESTRICTIONS,
  LIST_RESTRICTION_RULES,
  LIST_RESTRICTED_FIELDS,
  REMOVE_RESTRICTIONS,
  RESTRICTED_FIELDS_AUDIT,
  RESTRICTED_FIELDS_REPOSITORY,
  RESTRICTED_FIELDS_XLSX,
} from './tokens';
import { CorporateProxyGuard } from './presentation/corporate-proxy.guard';
import { RestrictedFieldsController } from './presentation/restricted-fields.controller';

@Module({
  controllers: [RestrictedFieldsController],
  providers: [
    {
      provide: RESTRICTED_FIELDS_REPOSITORY,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): RestrictedFieldsRepository => {
        const config = configService.getOrThrow<AppConfig>('app');
        const options: SiexPersistenceOptions = {
          ...(config.siexDatabaseUri ? { uri: config.siexDatabaseUri } : {}),
          ...(config.siexDatabaseName ? { database: config.siexDatabaseName } : {}),
          collection: config.siexCollectionName,
        };
        return new MongoRestrictedFieldsRepository(options);
      },
    },
    {
      provide: RESTRICTED_FIELDS_AUDIT,
      useClass: RestrictedFieldsAuditAdapter,
    },
    {
      provide: LIST_RESTRICTED_FIELDS,
      inject: [RESTRICTED_FIELDS_REPOSITORY],
      useFactory: (repository: RestrictedFieldsRepository) =>
        new ListRestrictedFieldsUseCase(repository),
    },
    {
      provide: LIST_RESTRICTION_RULES,
      useFactory: () => new ListRestrictionRulesUseCase(),
    },
    {
      provide: GET_FIELD_RESTRICTIONS,
      inject: [RESTRICTED_FIELDS_REPOSITORY],
      useFactory: (repository: RestrictedFieldsRepository) =>
        new GetFieldRestrictionsUseCase(repository),
    },
    {
      provide: ADD_RESTRICTIONS,
      inject: [RESTRICTED_FIELDS_REPOSITORY, RESTRICTED_FIELDS_AUDIT],
      useFactory: (repository: RestrictedFieldsRepository, audit: AuditPort) =>
        new AddRestrictionsUseCase(repository, audit),
    },
    {
      provide: REMOVE_RESTRICTIONS,
      inject: [RESTRICTED_FIELDS_REPOSITORY, RESTRICTED_FIELDS_AUDIT],
      useFactory: (repository: RestrictedFieldsRepository, audit: AuditPort) =>
        new RemoveRestrictionsUseCase(repository, audit),
    },
    {
      provide: EXPORT_RESTRICTED_FIELDS,
      inject: [RESTRICTED_FIELDS_REPOSITORY],
      useFactory: (repository: RestrictedFieldsRepository) =>
        new ExportRestrictedFieldsUseCase(repository),
    },
    {
      provide: RESTRICTED_FIELDS_XLSX,
      useClass: RestrictedFieldsXlsxExporter,
    },
    CorporateProxyGuard,
  ],
})
export class SiexRestrictedFieldsModule {}
