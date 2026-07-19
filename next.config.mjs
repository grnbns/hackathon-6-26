/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3'],
    // db/index.ts loads the sqlite file and migration SQL via fs.readFileSync/Database() at
    // runtime, not a static import Next.js's file tracer can follow — so without this, the
    // serverless bundle silently ships without the DB and every route 500s on deploy.
    outputFileTracingIncludes: {
      '/**/*': ['./db/vcbrain.sqlite', './db/migrations/**/*'],
    },
  },
};

export default nextConfig;
