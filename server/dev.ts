/** Local API server for development: bun run server (the Vite dev server proxies /api to it). */
import { createServer } from 'node:http'
import handler from './node.js'

const port = Number(process.env.API_PORT ?? 3001)
createServer((req, res) => void handler(req, res)).listen(port, () => {
  console.log(`NaiKiDukaan API listening on http://localhost:${port}`)
})
