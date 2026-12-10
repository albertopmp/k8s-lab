/**
 * Mitek: types and constants shared by the mitek-kargo frontend and backend.
 *
 * @packageDocumentation
 */

/**
 * Catalog annotation naming the Kargo Project that holds a component's
 * Warehouse. The Warehouse is named after the component (its app directory).
 *
 * @public
 */
export const MITEK_KARGO_PROJECT_ANNOTATION = 'kargo/project';

/**
 * Freight as served by the mitek-kargo backend: only the fields Backstage uses.
 *
 * @public
 */
export type MitekFreight = {
  name: string;
  alias?: string;
  commits: { id: string; message?: string }[];
};

/**
 * Response of `GET /projects/:project/warehouses/:warehouse/freight`.
 *
 * @public
 */
export type MitekFreightList = { items: MitekFreight[] };

/**
 * Response of `GET /projects/:project/freight/:freight/stages`: Stage names.
 *
 * @public
 */
export type MitekStageList = { items: string[] };

/**
 * A component's AWS secret (catalog Resource of type `aws-secret`), as it
 * stands in a Kargo Stage.
 *
 * @public
 */
export type MitekSecretPlan = {
  /** Resource name, `<component>-<secret>`. The form stores each value as `secrets["<resource>/<key>"]`. */
  resource: string;
  /** Name in AWS Secrets Manager: `<stage>/<component>/<secret>`. */
  awsName: string;
  exists: boolean;
  /** Keys in catalog-info that AWS lacks: all of them if the secret doesn't exist. */
  missingKeys: string[];
  /** Keys in AWS no longer in catalog-info. They are kept: warning only. */
  extraKeys: string[];
};

/**
 * Response of `GET /secrets?entityRef=&stage=`: the Stage's AWS account and
 * region (from its `mitek.io/aws-*` annotations) and the component's secrets.
 *
 * @public
 */
export type MitekSecretsPlan = {
  accountName?: string;
  accountId?: string;
  region?: string;
  items: MitekSecretPlan[];
};
