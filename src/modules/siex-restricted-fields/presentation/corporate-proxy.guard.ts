import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ProxyAuthGuard } from '@gs/proxy';

@Injectable()
export class CorporateProxyGuard implements CanActivate {
  constructor(
    @Inject(ProxyAuthGuard)
    private readonly proxyAuthGuard: ProxyAuthGuard,
  ) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return this.proxyAuthGuard.canActivate(context);
  }
}
