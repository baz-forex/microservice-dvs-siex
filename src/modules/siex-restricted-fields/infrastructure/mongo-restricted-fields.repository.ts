import {
  Collection,
  MongoClient,
  type Filter,
  type UpdateFilter,
} from 'mongodb';
import type {
  RestrictedFieldsRepository,
  RestrictedFieldQuery,
  RestrictedFieldSummary,
  RestrictedFieldExport,
  RestrictionMutation,
  MutationStatus,
} from '../application';
import type { RestrictionRule } from '../domain';
import {
  rulePath,
  type CampoRestringidoDocument,
} from './campo-restringido.document';
import {
  toExport,
  toQuery,
  toSummary,
} from './campo-restringido.mapper';

export interface SiexPersistenceOptions {
  uri?: string;
  database?: string;
  collection: string;
}

export class SiexPersistenceConfigurationError extends Error {
  constructor() {
    super('SIEX persistence configuration is incomplete');
    this.name = 'SiexPersistenceConfigurationError';
  }
}

export class MongoRestrictedFieldsRepository implements RestrictedFieldsRepository {
  private client: MongoClient | undefined;
  private collection: Collection<CampoRestringidoDocument> | undefined;

  constructor(private readonly options: SiexPersistenceOptions) {}

  async listActive(): Promise<readonly RestrictedFieldSummary[]> {
    const documents = await (await this.getCollection())
      .find(
        { activo: true },
        { projection: { _id: 1, descripcion: 1 } },
      )
      .toArray();
    return documents.map(toSummary);
  }

  async findActiveByRule(
    fieldId: string,
    rule: RestrictionRule,
  ): Promise<RestrictedFieldQuery | null> {
    const document = await (await this.getCollection()).findOne(
      {
        _id: fieldId,
        activo: true,
        [`${rule}.activo`]: true,
      } as Filter<CampoRestringidoDocument>,
      {
        projection: {
          _id: 1,
          descripcion: 1,
          activo: 1,
          [`${rule}.activo`]: 1,
          [`${rule}.descripcion`]: 1,
          [`${rule}.palabras`]: 1,
        },
      },
    );
    return document ? toQuery(document, rule) : null;
  }

  async listActiveForExport(): Promise<readonly RestrictedFieldExport[]> {
    const documents = await (await this.getCollection())
      .find({ activo: true })
      .toArray();
    return documents.map(toExport);
  }

  async addRestriction(command: RestrictionMutation): Promise<MutationStatus> {
    const update: UpdateFilter<CampoRestringidoDocument> = {
      $addToSet: { [rulePath(command.rule)]: command.restriction },
    };
    const result = await (await this.getCollection()).updateOne(
      { _id: command.fieldId },
      update,
    );
    if (result.matchedCount === 0) return 'field-not-found';
    return result.modifiedCount === 0 ? 'duplicate' : 'updated';
  }

  async removeRestriction(command: RestrictionMutation): Promise<MutationStatus> {
    const update: UpdateFilter<CampoRestringidoDocument> = {
      $pull: { [rulePath(command.rule)]: command.restriction },
    };
    const result = await (await this.getCollection()).updateOne(
      { _id: command.fieldId },
      update,
    );
    if (result.matchedCount === 0) return 'field-not-found';
    return result.modifiedCount === 0 ? 'restriction-not-found' : 'updated';
  }

  async close(): Promise<void> {
    await this.client?.close();
    this.client = undefined;
    this.collection = undefined;
  }

  private async getCollection(): Promise<Collection<CampoRestringidoDocument>> {
    if (this.collection) return this.collection;
    if (!this.options.uri || !this.options.database || !this.options.collection) {
      throw new SiexPersistenceConfigurationError();
    }

    this.client = new MongoClient(this.options.uri);
    await this.client.connect();
    this.collection = this.client
      .db(this.options.database)
      .collection<CampoRestringidoDocument>(this.options.collection);
    return this.collection;
  }
}
