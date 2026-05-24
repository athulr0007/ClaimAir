import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs/promises'
import { pathToFileURL } from 'url'

function vercelApiMiddleware() {
  return {
    name: 'vite:vercel-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const requestPath = req.originalUrl || req.url || ''
        if (!requestPath.startsWith('/api/')) {
          return next()
        }

        const url = new URL(requestPath, 'http://localhost')
        const route = url.pathname.replace(/^\/api\//, '')
        const filePath = path.join(process.cwd(), 'api', `${route}.js`)

        try {
          await fs.access(filePath)
        } catch {
          res.statusCode = 404
          return res.end('Not Found')
        }

        if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
          const chunks = []
          for await (const chunk of req) {
            chunks.push(chunk)
          }
          const rawBody = Buffer.concat(chunks).toString('utf-8')
          if (rawBody) {
            if (req.headers['content-type']?.includes('application/json')) {
              try {
                req.body = JSON.parse(rawBody)
              } catch {
                req.body = rawBody
              }
            } else {
              req.body = rawBody
            }
          }
        }

        req.url = requestPath
        req.query = Object.fromEntries(url.searchParams.entries())
        req.path = url.pathname

        res.status = (code) => {
          res.statusCode = code
          return res
        }

        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
          return res
        }

        try {
          const fileUrl = pathToFileURL(filePath)
          const mod = await import(`${fileUrl.href}?t=${Date.now()}`)
          if (!mod?.default) {
            throw new Error('API handler not found')
          }
          await mod.default(req, res)
        } catch (error) {
          console.error('[vite:vercel-api-middleware] API error', error)
          if (!res.writableEnded) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: error.message || 'Internal server error' }))
          }
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  Object.assign(process.env, env)

  return {
    plugins: [react(), vercelApiMiddleware()],
    server: {
      port: 3000
    }
  }
})
