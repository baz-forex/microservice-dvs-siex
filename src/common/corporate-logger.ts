import type { Type } from '@nestjs/common';

type CorporateLoggerModule = typeof import('@gs/logger');

let loadedLogger: CorporateLoggerModule | undefined;

/**
 * Loads the corporate logger without composing monitoring when it is disabled.
 *
 * @gs/logger creates monitoring timers while its module is loaded. The disabled
 * path preserves the logger configuration for local logs but removes timers
 * created during the controlled import.
 */
export function loadCorporateLogger(): CorporateLoggerModule {
  if (loadedLogger) return loadedLogger;

  if (process.env.AWS_LOG_ENABLED !== 'false') {
    loadedLogger = require('@gs/logger') as CorporateLoggerModule;
    return loadedLogger;
  }

  const timers: ReturnType<typeof setInterval>[] = [];
  const originalSetInterval = globalThis.setInterval;
  globalThis.setInterval = ((...args: Parameters<typeof setInterval>) => {
    const timer = originalSetInterval(...args);
    timers.push(timer);
    return timer;
  }) as typeof setInterval;

  try {
    loadedLogger = require('@gs/logger') as CorporateLoggerModule;
    return loadedLogger;
  } finally {
    globalThis.setInterval = originalSetInterval;
    timers.forEach(timer => clearInterval(timer));
  }
}

export function loadMonitoringModules(): Type<unknown>[] {
  if (process.env.AWS_LOG_ENABLED === 'false') return [];
  return [loadCorporateLogger().MonitoringModule as Type<unknown>];
}
