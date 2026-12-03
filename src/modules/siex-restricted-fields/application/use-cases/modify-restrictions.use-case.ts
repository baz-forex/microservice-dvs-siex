import type {
  AuditPort,
  MutationStatus,
  RestrictedFieldsRepository,
} from '../ports';
import type { RestrictionRule } from '../../domain';

export interface ModifyRestrictionsCommand {
  fieldIds: readonly string[];
  rule: RestrictionRule;
  restriction: string;
  correlationId?: string;
}

export interface FieldMutationResult {
  fieldId: string;
  status: MutationStatus;
}

export class AddRestrictionsUseCase {
  constructor(
    protected readonly repository: RestrictedFieldsRepository,
    protected readonly audit: AuditPort,
  ) {}

  async execute(
    command: ModifyRestrictionsCommand,
  ): Promise<readonly FieldMutationResult[]> {
    return this.modify(command, 'REGISTRAR');
  }

  protected async modify(
    command: ModifyRestrictionsCommand,
    action: 'REGISTRAR' | 'ELIMINAR',
  ): Promise<readonly FieldMutationResult[]> {
    await this.audit.assertReady();
    const results: FieldMutationResult[] = [];
    for (const fieldId of command.fieldIds) {
      const mutation = {
        fieldId,
        rule: command.rule,
        restriction: command.restriction,
      };
      const status = action === 'REGISTRAR'
        ? await this.repository.addRestriction(mutation)
        : await this.repository.removeRestriction(mutation);
      if (status === 'updated') {
        await this.audit.record({
          action,
          fieldId,
          rule: command.rule,
          restriction: command.restriction,
          ...(command.correlationId ? { correlationId: command.correlationId } : {}),
        });
      }
      results.push({ fieldId, status });
    }
    return results;
  }
}

export class RemoveRestrictionsUseCase extends AddRestrictionsUseCase {
  override async execute(
    command: ModifyRestrictionsCommand,
  ): Promise<readonly FieldMutationResult[]> {
    return this.modifyForRemoval(command);
  }

  private async modifyForRemoval(
    command: ModifyRestrictionsCommand,
  ): Promise<readonly FieldMutationResult[]> {
    return this.modify(command, 'ELIMINAR');
  }
}
