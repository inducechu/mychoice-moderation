import { defineConfig } from 'vite'
import { proxy } from './api.js'

function connect({ middlewares }) {
  middlewares.use((req, res, next) => req.url.startsWith('/api/') ? proxy(req, res) : next())
}

export default defineConfig({
  plugins: [{
    name: 'mychoice-gateway',
    configureServer: connect,
    configurePreviewServer: connect
  }]
})
