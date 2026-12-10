const HTTP_METHODS = new Set([
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
]);

interface OpenApiParameter {
  name?: string;
  in?: string;
  required?: boolean;
  description?: string;
  schema?: Record<string, string>;
}

interface OpenApiOperation {
  responses?: unknown;
  parameters?: OpenApiParameter[];
}

interface OpenApiDocument {
  paths?: unknown;
}

export const SIEX_RESTRICTED_FIELDS_PATH = '/api/siex/configuraciones/campos-restringidos';

export interface AuthenticationHeaderNames {
  proxyHeaderName: string;
  securityHeaderName: string;
}

export function addConfiguredAuthenticationHeaders(
  document: OpenApiDocument,
  headers: AuthenticationHeaderNames,
  operationPathPrefix: string,
): void {
  const authenticationParameters: OpenApiParameter[] = [
    {
      name: headers.proxyHeaderName,
      in: 'header',
      required: true,
      description: 'Token requerido por el proxy corporativo.',
      schema: { type: 'string' },
    },
    {
      name: headers.securityHeaderName,
      in: 'header',
      required: true,
      description: 'Identificador de acceso requerido por el proxy corporativo.',
      schema: { type: 'string' },
    },
  ];

  if (!document.paths || typeof document.paths !== 'object') return;

  const normalizedPathPrefix = operationPathPrefix.startsWith('/')
    ? operationPathPrefix
    : `/${operationPathPrefix}`;
  for (const [path, rawPathItem] of Object.entries(document.paths as Record<string, unknown>)) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (
      normalizedPath !== normalizedPathPrefix
      && !normalizedPath.startsWith(`${normalizedPathPrefix}/`)
    ) continue;
    const pathItem = rawPathItem;
    if (!pathItem || typeof pathItem !== 'object') continue;
    for (const [method, candidate] of Object.entries(pathItem as Record<string, unknown>)) {
      if (!HTTP_METHODS.has(method) || !candidate || typeof candidate !== 'object') continue;
      const operation = candidate as OpenApiOperation;
      if (!operation.responses) continue;

      const parameters = operation.parameters ?? [];
      const existingNames = new Set(
        parameters
          .filter(parameter => parameter.in === 'header')
          .map(parameter => parameter.name),
      );
      operation.parameters = [
        ...parameters,
        ...authenticationParameters.filter(parameter => !existingNames.has(parameter.name)),
      ];
    }
  }
}
