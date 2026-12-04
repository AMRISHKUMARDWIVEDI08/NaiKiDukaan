/**
 * Vercel serverless entry: every /api/* request is handled by the booking API in server/.
 * vercel.json rewrites /api/<anything> to this one function (Vercel's file-based catch-all only
 * matched single-segment paths such as /api/me, so /api/auth/nonce and other nested routes were 404).
 * Required environment variables (set in the Vercel project, never in code):
 * DATABASE_URL, SESSION_SECRET. See docs/DEPLOYMENT.md.
 */
import handler from '../server/node.js'

export default handler
