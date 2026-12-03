import type {
  RestrictedFieldExport,
  RestrictedFieldsRepository,
} from '../ports';

export class ExportRestrictedFieldsUseCase {
  constructor(private readonly repository: RestrictedFieldsRepository) {}

  execute(): Promise<readonly RestrictedFieldExport[]> {
    return this.repository.listActiveForExport();
  }
}
