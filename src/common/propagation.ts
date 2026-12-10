import hpropagate from 'hpropagate';

export const HPROPAGATE_HEADERS = [
  'traceparent',
  'tracestate',
  'x-b3-traceid',
  'x-b3-spanid',
  'x-b3-parentspanid',
  'x-b3-sampled',
  'x-b3-flags',
  'x-ot-span-context',
] as const;

export const HPROPAGATE_OPTIONS = {
  setAndPropagateCorrelationId: false,
  propagateInResponses: false,
  headersToPropagate: [...HPROPAGATE_HEADERS],
} as const;

let initialized = false;

export function initializeHeaderPropagation(enabled = true): void {
  if (!enabled || initialized) return;
  hpropagate(HPROPAGATE_OPTIONS);
  initialized = true;
}
