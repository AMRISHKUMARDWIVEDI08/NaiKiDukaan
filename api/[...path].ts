/**
 * Vercel serverless entry: every /api/* request is handled by the booking API in server/.
 * Required environment variables (set in the Vercel project, never in code):
 * DATABASE_URL, SESSION_SECRET. See docs/DEPLOYMENT.md.
 */
import handler from '../server/node.js'

export default handler
