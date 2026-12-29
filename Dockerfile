# Imagem de produção da app. Serve para PARIDADE, não para o dia a dia:
# desenvolvimento continua sendo `npm run dev` no host (plano §7.3). O valor
# dela é provar que a imagem builda e sobe ANTES de a Vercel descobrir, e
# deixar o repositório rodável por quem clonar.

# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# `--ignore-scripts`: nenhum postinstall precisa rodar para o build, e menos
# script de terceiro executando na imagem é menos superfície.
RUN npm ci --ignore-scripts

# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# ARMADILHA QUE MORDE: variáveis NEXT_PUBLIC_* são EMBUTIDAS NO BUNDLE em tempo
# de BUILD, não lidas em runtime. Passá-las só no `environment` do compose
# produz uma imagem com `undefined` no lugar da URL, e o erro só aparece no
# navegador, como "Invalid URL". Por isso são build args.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

# DATABASE_URL_ADMIN NÃO entra aqui. É segredo de runtime, e segredo em ARG fica
# gravado no histórico de camadas da imagem.
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------------------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Usuário não-root. `node` já existe na imagem base.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=build /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
