/**
 * embedded-postgres ships dist/index.d.ts but its package.json "exports" has no "types"
 * condition, so tsc cannot see it. Minimal declaration of the surface verify uses
 * (mirrors node_modules/embedded-postgres/dist/index.d.ts).
 */
declare module "embedded-postgres" {
  interface EmbeddedPostgresOptions {
    databaseDir: string;
    user: string;
    password: string;
    port: number;
    persistent: boolean;
    autoRehydrateSymlinks?: boolean;
    onLog?: () => void;
    onError?: (message: string) => void;
  }
  export default class EmbeddedPostgres {
    constructor(options?: Partial<EmbeddedPostgresOptions>);
    initialise(): Promise<void>;
    start(): Promise<void>;
    stop(): Promise<void>;
    createDatabase(name: string): Promise<void>;
    dropDatabase(name: string): Promise<void>;
  }
}
