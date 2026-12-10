import { coreServices, createBackendPlugin } from '@backstage/backend-plugin-api';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import { MitekKargoClient } from './MitekKargoClient';
import { createRouter } from './router';

/**
 * Mitek: backend plugin serving Kargo data to Backstage at /api/mitek-kargo.
 * Config: mitek.kargo.{baseUrl, token, uiUrl}.
 */
export const mitekKargoPlugin = createBackendPlugin({
  pluginId: 'mitek-kargo',
  register(env) {
    env.registerInit({
      deps: {
        config: coreServices.rootConfig,
        logger: coreServices.logger,
        httpRouter: coreServices.httpRouter,
        httpAuth: coreServices.httpAuth,
        catalog: catalogServiceRef,
      },
      async init({ config, logger, httpRouter, httpAuth, catalog }) {
        const client = MitekKargoClient.fromConfig(config);
        if (!client) logger.warn('Kargo is not configured; /api/mitek-kargo returns 503');
        httpRouter.use(createRouter(client, logger, catalog, httpAuth));
      },
    });
  },
});
