import type { Db } from './Db'
import { createDb } from './SqlJsDb'
import { CatalogRepo } from './repositories/CatalogRepo'
import { ApplicationsRepo } from './repositories/ApplicationsRepo'
import { SessionsRepo } from './repositories/SessionsRepo'
import { StatsRepo } from './repositories/StatsRepo'
import { RecapRepo } from './repositories/RecapRepo'

export interface Store {
  db: Db
  catalog: CatalogRepo
  apps: ApplicationsRepo
  sessions: SessionsRepo
  stats: StatsRepo
  recaps: RecapRepo
}

export async function createStore(dbPath: string, now: number): Promise<Store> {
  const db = await createDb(dbPath)
  const catalog = new CatalogRepo(db)
  catalog.bootstrap(now)
  return {
    db,
    catalog,
    apps: new ApplicationsRepo(db),
    sessions: new SessionsRepo(db),
    stats: new StatsRepo(db),
    recaps: new RecapRepo(db)
  }
}
