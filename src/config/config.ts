import dotenv from 'dotenv';
import type { ClassTransformOptions } from 'class-transformer';
import { validateEnv } from '../validate-env';

dotenv.config();

export interface AppConfig {
  nodeEnv: string;
  port: number;
  microserviceUrl: string;
  microservicePrefix: string;
  microserviceVersion: string;
  microservicePath: string;
  tokenHeader: string;
  accessHeader: string;
  proxyHeaderName: string;
  securityHeaderName: string;
  verificationHeader?: string;
  siexDatabaseUri?: string;
  siexDatabaseName?: string;
  siexCollectionName: string;
  logLevel: string;
  monitoringEnabled: boolean;
  hpropagateEnabled: boolean;
  serializer: ClassTransformOptions;
}

function normalizePath(value: string): string {
  const path = value.trim().replace(/^\/+|\/+$/g, '');
  return path ? `/${path}` : '';
}

function normalizeVersion(value: string): string {
  const version = value.trim().replace(/^\/+|\/+$/g, '');
  if (!version) return '';
  return version.startsWith('v') ? version.slice(1) : version;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  if (!['development', 'test', 'production', 'staging'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be one of: development, test, production, staging');
  }

  const required = ['MICROSERVICE_PORT'];
  const missing = required.filter(key => !env[key]?.trim());
  if (missing.length > 0) throw new Error(`Missing required configuration: ${missing.join(', ')}`);

  const port = Number(env.MICROSERVICE_PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('MICROSERVICE_PORT must be a valid TCP port');
  }
  const microservicePrefix = normalizePath(env.MICROSERVICE_PREFIX || '');
  const microserviceVersion = normalizeVersion(env.MICROSERVICE_VERSION || '1') || '1';
  const microservicePath = `${microservicePrefix}/v${microserviceVersion}`.replace(/\/+/g, '/').replace(/\/$/, '');
  const microserviceUrl = (env.MICROSERVICE_URL?.trim() || `http://localhost:${port}`).replace(/\/+$/, '');
  try {
    new URL(microserviceUrl);
  } catch {
    throw new Error('MICROSERVICE_URL must be a valid URL');
  }
  const proxyHeaderName = env.PROXY_HEADER_NAME?.trim()
    || env.PROXY_TOKEN_HEADER?.trim()
    || 'token';
  const securityHeaderName = env.SECURITY_HEADER_NAME?.trim()
    || env.PROXY_ACCESS_HEADER?.trim()
    || 'x-id-acceso';
  const siexDatabaseUri = env.SIEX_DATABASE_URI?.trim();
  const siexDatabaseName = env.SIEX_DATABASE_NAME?.trim();
  const siexCollectionName = env.SIEX_COLLECTION_NAME?.trim() || 'catCamposRestringidos';
  const serializer: ClassTransformOptions = {
    excludePrefixes: ['_'],
    enableCircularCheck: true,
    excludeExtraneousValues: true,
    exposeDefaultValues: true
  };

  return {
    nodeEnv,
    port,
    microserviceUrl,
    microservicePrefix,
    microserviceVersion,
    microservicePath,
    tokenHeader: proxyHeaderName,
    accessHeader: securityHeaderName,
    proxyHeaderName,
    securityHeaderName,
    ...(env.PROXY_VERIFICATION_HEADER?.trim() ? { verificationHeader: env.PROXY_VERIFICATION_HEADER.trim() } : {}),
    ...(siexDatabaseUri ? { siexDatabaseUri } : {}),
    ...(siexDatabaseName ? { siexDatabaseName } : {}),
    siexCollectionName,
    logLevel: env.LOG_LEVEL || 'info',
    monitoringEnabled: env.AWS_LOG_ENABLED !== 'false',
    hpropagateEnabled: env.HPROPAGATE_ENABLED !== 'false',
    serializer
  };
}

export function configuration(): Record<string, unknown> {
  const config = loadConfig(process.env);
  return {
    app: config,
    server: {
      url: config.microserviceUrl,
      prefix: config.microservicePrefix,
      port: config.port,
      version: config.microserviceVersion
    },
    headers: {
      token: config.tokenHeader,
      access: config.accessHeader,
      verification: config.verificationHeader
    },
    siexPersistence: {
      uri: config.siexDatabaseUri,
      database: config.siexDatabaseName,
      collection: config.siexCollectionName
    },
    serializer: config.serializer
  };
}

export { validateEnv };
