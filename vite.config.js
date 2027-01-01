import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'

const PAYMENT_PAGE_FILES = [
  path.resolve(__dirname, './src/pages/TerminalPurchase.jsx'),
  path.resolve(__dirname, './src/pages/NewTransaction.jsx'),
]
const EXCLUDED_PAYMENT_FIELD_LABELS = new Set([
  'Choose action',
  'Transaction identifier',
  'Reason (optional)',
  'Refund amount',
  'Amount to capture now',
])

function discoverPaymentPageFields() {
  const labels = new Set()
  for (const file of PAYMENT_PAGE_FILES) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(/label\s*=\s*"([^"]+)"/g)) labels.add(match[1])
    for (const match of source.matchAll(/label\s*=\s*\{'([^']+)'\}/g)) labels.add(match[1])
    for (const match of source.matchAll(/<label[^>]*>([^<{]+)<\/label>/g)) labels.add(match[1].trim())
  }
  return [...labels]
    .filter((label) => !EXCLUDED_PAYMENT_FIELD_LABELS.has(label))
    .map((label) => ({
      id: `payment:${label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}`,
      label,
      source: 'Payment page',
      type: 'field',
    }))
}

function paymentPageFieldsPlugin() {
  const virtualId = 'virtual:payment-page-fields'
  const resolvedId = '\0' + virtualId
  return {
    name: 'payment-page-fields',
    resolveId(id) {
      if (id === virtualId) return resolvedId
    },
    load(id) {
      if (id === resolvedId) {
        return `export const paymentPageFields = ${JSON.stringify(discoverPaymentPageFields())}`
      }
    },
    configureServer(server) {
      server.watcher.add(PAYMENT_PAGE_FILES)
      server.watcher.on('change', (file) => {
        if (PAYMENT_PAGE_FILES.includes(file)) {
          const module = server.moduleGraph.getModuleById(resolvedId)
          if (module) server.moduleGraph.invalidateModule(module)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), paymentPageFieldsPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ['.app.github.dev', '.devtunnels.ms'],
    proxy: {
      '/api': {
        target: 'http://localhost:8082',
        changeOrigin: true,
      }
    }
  }
})
