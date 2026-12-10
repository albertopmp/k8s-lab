import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import type { CatalogService } from '@backstage/plugin-catalog-node';
import {
  MITEK_KARGO_PROJECT_ANNOTATION,
  type MitekSecretsPlan,
} from '@internal/backstage-plugin-mitek-kargo-common';
import type { MitekKargoClient } from './MitekKargoClient';

/** Resource annotation: the secret's comma-separated key names. */
const KEYS_ANNOTATION = 'mitek.io/aws-secret-keys';

/**
 * Mock of AWS Secrets Manager until Backstage connects to AWS: secret name →
 * values, in this process's memory, so it resets when the backend restarts.
 * Seeded with guestbook's three cases in every Stage: token is complete,
 * db-credentials lacks `password`, api-key is not created.
 */
const mockAws = new Map<string, Record<string, string>>();
for (const env of ['dev', 'stg', 'prd']) {
  mockAws.set(`${env}/guestbook/token`, { token: 'mock' });
  mockAws.set(`${env}/guestbook/db-credentials`, { username: 'mock' });
}

/**
 * Mitek: the AWS secrets a component depends on (Resources of type
 * `aws-secret` in its dependsOn) and which keys each one lacks in a Stage.
 * Resources are named `<component>-<secret>` (unique in the catalog) and
 * the AWS secret `<stage>/<component>/<secret>`. The keys in AWS stand for
 * the secret's `mitek/secret-keys` tag.
 */
export async function planSecrets(
  catalog: CatalogService,
  credentials: BackstageCredentials,
  kargo: MitekKargoClient,
  entityRef: string,
  stage: string,
): Promise<MitekSecretsPlan> {
  const entity = await catalog.getEntityByRef(entityRef, { credentials });
  const project = entity?.metadata.annotations?.[MITEK_KARGO_PROJECT_ANNOTATION];
  if (!entity || !project) {
    throw new Error(`${entityRef} is not in the catalog or has no ${MITEK_KARGO_PROJECT_ANNOTATION} annotation`);
  }
  const component = entity.metadata.name;
  const stageAnnotations = await kargo.getStageAnnotations(project, stage);

  const entityRefs = (entity.relations ?? [])
    .filter(r => r.type === 'dependsOn' && r.targetRef.startsWith('resource:'))
    .map(r => r.targetRef);
  const { items } = await catalog.getEntitiesByRefs({ entityRefs }, { credentials });

  return {
    accountName: stageAnnotations['mitek.io/aws-account-name'],
    accountId: stageAnnotations['mitek.io/aws-account-id'],
    region: stageAnnotations['mitek.io/aws-region'],
    items: items
      .filter(e => e?.spec?.type === 'aws-secret')
      .map(e => {
        const resource = e!.metadata.name;
        if (!resource.startsWith(`${component}-`)) {
          throw new Error(`Secret ${resource} must be named ${component}-<secret>`);
        }
        const awsName = `${stage}/${component}/${resource.slice(component.length + 1)}`;
        const keys = (e!.metadata.annotations?.[KEYS_ANNOTATION] ?? '').split(',').map(k => k.trim()).filter(Boolean);
        const existing = mockAws.get(awsName);
        const existingKeys = Object.keys(existing ?? {});
        return {
          resource,
          awsName,
          exists: !!existing,
          missingKeys: keys.filter(k => !existingKeys.includes(k)),
          extraKeys: existingKeys.filter(k => !keys.includes(k)),
        };
      }),
  };
}

/** Creates the secret, or adds the keys to it (mock of CreateSecret / PutSecretValue). */
export function putSecretValues(awsName: string, values: Record<string, string>) {
  mockAws.set(awsName, { ...mockAws.get(awsName), ...values });
}
