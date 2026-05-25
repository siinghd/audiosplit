import express from 'express'
import compression from 'compression'
import sirv from 'sirv'
import { renderPage } from 'vike/server'

const isProduction = process.env.NODE_ENV === 'production'
const port = process.env.PORT || 3000

async function startServer() {
  const app = express()

  app.use(compression())

  if (isProduction) {
    // In production, serve static assets from dist/client
    app.use(sirv('dist/client', {
      extensions: [],
      gzip: true,
      brotli: true
    }))
  } else {
    // In development, use Vite's dev server
    const vite = await import('vite')
    const viteDevServer = await vite.createServer({
      server: { middlewareMode: true }
    })
    app.use(viteDevServer.middlewares)
  }

  // Vike handler
  app.get('*', async (req, res, next) => {
    const pageContextInit = {
      urlOriginal: req.originalUrl
    }
    const pageContext = await renderPage(pageContextInit)
    const { httpResponse } = pageContext

    if (!httpResponse) {
      return next()
    }

    const { body, statusCode, headers } = httpResponse
    headers.forEach(([name, value]) => res.setHeader(name, value))
    res.status(statusCode).send(body)
  })

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`)
  })
}

startServer()
