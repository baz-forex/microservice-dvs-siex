import type {
  RestrictedFieldsRepository,
  RestrictedFieldQuery,
} from '../ports';
import type { RestrictionRule } from '../../domain';

export class GetFieldRestrictionsUseCase {
  constructor(private readonly repository: RestrictedFieldsRepository) {}

  execute(
    fieldId: string,
    rule: RestrictionRule,
  ): Promise<RestrictedFieldQuery | null> {
    return this.repository.findActiveByRule(fieldId, rule);
  }
}
