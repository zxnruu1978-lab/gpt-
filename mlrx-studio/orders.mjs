import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
const file = resolve(process.env.ORDER_DIR || './orders', 'briefs.sqlite')
const db = new DatabaseSync(file, { readOnly: true })
const briefs = db.prepare('SELECT * FROM briefs ORDER BY created DESC').all()
console.log(
  JSON.stringify(
    briefs.map((row) => ({ ...row, services: JSON.parse(row.services) })),
    null,
    2,
  ),
)
db.close()
