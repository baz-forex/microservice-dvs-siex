declare module 'hpropagate' {
  interface HPropagateOptions {
    setAndPropagateCorrelationId?: boolean;
    propagateInResponses?: boolean;
    headersToPropagate?: readonly string[];
  }

  interface HPropagate {
    (options?: HPropagateOptions): void;
    getHeader(name: string): string | undefined;
  }

  const hpropagate: HPropagate;
  export default hpropagate;
}
