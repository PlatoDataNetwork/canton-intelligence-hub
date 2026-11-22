/** Overview data shape for the Evidence Atlas design. Values come from the live
 * Overview renderer (see overview-adapter.ts); null means the source is unavailable. */
export interface Metric { label: string; value: number | null; href?: string | undefined }
export interface Ranking { label: string; value: number; href?: string | undefined }
export interface Repository { name: string; contributors: number | null; momentum: number | null; href: string; repoHref?: string | undefined }
export interface Module { label: string; href: string; status: string; available: boolean; description: string }
export interface AtlasData {
  brand: string; registryDate: string | null; githubDate: string | null;
  introduction: string; projectCount: number | null; projectHref?: string | undefined;
  metrics: Metric[]; utilities: Ranking[]; roles: Ranking[]; adoption: Ranking[];
  github: Metric[]; repositories: Repository[]; modules: Module[];
}
