import type { CatalogService } from '@backstage/plugin-catalog-node';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import type { MitekKargoClient } from './MitekKargoClient';
import { planSecrets, putSecretValues } from './secrets';

/**
 * Mitek: `mitek:aws:secrets:sync` creates or updates the AWS secrets a
 * component depends on, for a Kargo Stage, before it is promoted there.
 * Checks AWS again (the form's view may be stale) and writes only the missing
 * keys, whose values the form put in the task's secrets as
 * `secrets["<resource>/<key>"]`. Never logs values. AWS is mocked for now.
 */
export function createSyncSecretsAction(client: MitekKargoClient | undefined, catalog: CatalogService) {
  return createTemplateAction({
    id: 'mitek:aws:secrets:sync',
    description: "Creates or updates a component's AWS secrets for a Kargo Stage",
    schema: {
      input: {
        entityRef: z => z.string({ description: 'Component, e.g. component:default/guestbook' }),
        stage: z => z.string({ description: 'Stage the secrets are for, e.g. stg' }),
      },
    },

    async handler(ctx) {
      const { entityRef, stage } = ctx.input;
      if (!client) {
        throw new Error('Kargo is not configured in Backstage (mitek.kargo.baseUrl / mitek.kargo.token)');
      }

      const plan = await planSecrets(catalog, await ctx.getInitiatorCredentials(), client, entityRef, stage);
      for (const s of plan.items) {
        if (s.extraKeys.length) {
          ctx.logger.warn(`${s.awsName} keeps keys no longer in catalog-info: ${s.extraKeys.join(', ')}`);
        }
        if (!s.missingKeys.length) {
          ctx.logger.info(`${s.awsName} is up to date`);
          continue;
        }
        const values = Object.fromEntries(
          s.missingKeys.map(key => {
            const value = ctx.secrets?.[`${s.resource}/${key}`];
            if (!value) throw new Error(`No value was entered for ${key} of ${s.awsName}`);
            return [key, value];
          }),
        );
        putSecretValues(s.awsName, values);
        ctx.logger.info(`${s.exists ? 'Updated' : 'Created'} ${s.awsName} (keys ${s.missingKeys.join(', ')})`);
      }
    },
  });
}
