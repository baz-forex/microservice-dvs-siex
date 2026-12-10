declare module 'express-correlation-id' {
  import type { RequestHandler } from 'express';

  interface Correlator {
    (options?: { header?: string }): RequestHandler;
    getId(): string | undefined;
    setId(id: string): void;
  }

  const correlator: Correlator;
  export default correlator;
}
