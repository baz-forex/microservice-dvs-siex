module.exports = {
  forbidden: [
    {
      name: 'no-domain-framework-or-persistence',
      comment: 'El dominio debe permanecer libre de framework y persistencia.',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/domain/[^/]+\\.ts$' },
      to: { path: '(node_modules|src/modules/.*/infrastructure|mongoose|@nestjs)' }
    },
    {
      name: 'no-application-infrastructure-or-presentation',
      comment: 'Application depende de puertos, no de adapters o presentation.',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/application' },
      to: { path: '^src/modules/.*/(infrastructure|presentation)' }
    },
    {
      name: 'no-channel-product-application-http-transport',
      comment: 'Channel Product application solo expone resultados neutrales; el transporte pertenece a presentation.',
      severity: 'error',
      from: { path: '^src/modules/channel-product/application' },
      to: { path: '(@nestjs|class-validator|class-transformer|@gs/errors|src/modules/.*/presentation|src/modules/common/serializers)' }
    },
    {
      name: 'no-blocks-cross-context-internals',
      comment: 'Blocks no consume internals de otros bounded contexts; composition roots y pruebas quedan fuera de esta regla.',
      severity: 'error',
      from: { path: '^src/modules/blocks/(?!.*(__test__|\\.imports\\.ts$|\\.module\\.ts$))' },
      to: { path: '^src/modules/(coins|operations|channel-product)/(domain|application|infrastructure|presentation)/' }
    },
    {
      name: 'no-coins-cross-context-internals',
      comment: 'Coins no consume internals de otros bounded contexts; composition roots y pruebas quedan fuera de esta regla.',
      severity: 'error',
      from: { path: '^src/modules/coins/(?!.*(__test__|\\.imports\\.ts$|\\.module\\.ts$))' },
      to: { path: '^src/modules/(blocks|operations|channel-product)/(domain|application|infrastructure|presentation)/' }
    },
    {
      name: 'no-operations-cross-context-internals',
      comment: 'Operations integra referencias mediante puertos; composition roots y pruebas quedan fuera de esta regla.',
      severity: 'error',
      from: { path: '^src/modules/operations/(?!.*(__test__|\\.imports\\.ts$|\\.module\\.ts$))' },
      to: { path: '^src/modules/(blocks|coins|channel-product)/(domain|application|infrastructure|presentation)/' }
    },
    {
      name: 'no-channel-product-cross-context-internals',
      comment: 'Channel Product integra referencias mediante puertos; composition roots y pruebas quedan fuera de esta regla.',
      severity: 'error',
      from: { path: '^src/modules/channel-product/(?!.*(__test__|\\.imports\\.ts$|\\.module\\.ts$))' },
      to: { path: '^src/modules/(blocks|coins|operations)/(domain|application|infrastructure|presentation)/' }
    },
    {
      name: 'no-legacy-database',
      comment: 'La persistencia central legacy no puede ser consumida.',
      severity: 'error',
      from: { path: '^(?!src/(database|shared/database|modules/.*/services))src/' },
      to: { path: '^src/(database|shared/database)/' }
    },
    {
      name: 'no-legacy-services',
      comment: 'Los módulos no deben consumir servicios legacy.',
      severity: 'error',
      from: { path: '^src/modules/(?!.*services)' },
      to: { path: '^src/modules/.+/services/' }
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true }
    }
  ],
  options: {
    tsConfig: { fileName: './tsconfig.json' },
    doNotFollow: { path: 'node_modules' }
  }
};
