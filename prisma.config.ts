import { defineConfig } from 'prisma/config'

export default defineConfig({
  datasource: {
    // Uses direct (unpooled) connection — required for migrations
    url: process.env.DATABASE_URL_UNPOOLED,
  },
})
