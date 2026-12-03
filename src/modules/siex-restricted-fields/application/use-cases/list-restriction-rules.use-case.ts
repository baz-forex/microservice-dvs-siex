import {
  RESTRICTION_RULE_CATALOG,
  type RestrictionRuleCatalogItem,
} from '../../domain';

export class ListRestrictionRulesUseCase {
  execute(): readonly RestrictionRuleCatalogItem[] {
    return RESTRICTION_RULE_CATALOG;
  }
}
