import { Injectable } from '@nestjs/common';

export interface MetricEvent {
  operation: string;
  status: number;
  durationMs: number;
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  outcome: 'success' | 'error' | 'timeout' | 'compensation' | 'parity-difference' | 'fallback';
  retries?: number;
  partial?: boolean;
  duplicateCount?: number;
}

@Injectable()
export class MetricsSink {
  private readonly events: MetricEvent[] = [];
  record(metric: MetricEvent): void { this.events.push({ ...metric }); }
  snapshot(): readonly MetricEvent[] { return [...this.events]; }
}
