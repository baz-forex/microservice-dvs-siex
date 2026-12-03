import type {
  RestrictedFieldSummary,
  RestrictedFieldsRepository,
} from '../ports';

export class ListRestrictedFieldsUseCase {
  constructor(private readonly repository: RestrictedFieldsRepository) {}

  execute(): Promise<readonly RestrictedFieldSummary[]> {
    return this.repository.listActive();
  }
}
