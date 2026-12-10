import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { EntityContentBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  EntityDashboardViewer,
  EntityGrafanaDashboardsCard,
  isDashboardSelectorAvailable,
  isOverviewDashboardAvailable,
} from '@backstage-community/plugin-grafana';

/**
 * Grafana tab on entity pages (entity-content:grafana): links to the
 * dashboards matching grafana/dashboard-selector on top, and the dashboard in
 * grafana/overview-dashboard embedded below. Shown on entities with either
 * annotation. The embedded dashboard's iframe has no height of its own (about
 * 150px), so it gets a fixed 800px box; a taller dashboard scrolls inside it.
 */
const grafanaContent = EntityContentBlueprint.make({
  params: {
    path: '/grafana',
    title: 'Grafana',
    filter: entity =>
      Boolean(isDashboardSelectorAvailable(entity)) ||
      isOverviewDashboardAvailable(entity),
    loader: async () => (
      <>
        <EntityGrafanaDashboardsCard />
        <div style={{ height: 800, marginTop: 24 }}>
          <EntityDashboardViewer />
        </div>
      </>
    ),
  },
});

export const grafanaModule = createFrontendModule({
  pluginId: 'grafana',
  extensions: [grafanaContent],
});
