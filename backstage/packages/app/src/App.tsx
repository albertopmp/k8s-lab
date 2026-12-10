import { createApp } from '@backstage/frontend-defaults';
import argocdPlugin, {
  argocdTranslationsModule,
} from '@backstage-community/plugin-argocd';
import githubActionsPlugin from '@backstage-community/plugin-github-actions/alpha';
import grafanaPlugin from '@backstage-community/plugin-grafana/alpha';
import {
  EntityDashboardViewer,
  isOverviewDashboardAvailable,
} from '@backstage-community/plugin-grafana';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { navModule } from './modules/nav';

// The Grafana overview card's iframe has no height of its own (about 150px),
// so wrap it in a box tall enough for a dashboard.
const grafana = grafanaPlugin.withOverrides({
  extensions: [
    grafanaPlugin.getExtension('entity-card:grafana/overview-dashboard').override({
      params: {
        filter: isOverviewDashboardAvailable,
        loader: async () => (
          <div style={{ height: 480 }}>
            <EntityDashboardViewer />
          </div>
        ),
      },
    }),
  ],
});

export default createApp({
  features: [
    catalogPlugin,
    navModule,
    argocdPlugin,
    argocdTranslationsModule,
    githubActionsPlugin,
    grafana,
  ],
});
