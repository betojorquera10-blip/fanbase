# FanBase en el VPS (EasyPanel). Una sola imagen para dos servicios del
# proyecto "fanbase" en EasyPanel:
#   - web:      el sitio y el panel (comando por defecto, puerto 3001)
#   - buscador: lee las fuentes todos los días y copia producción a staging
#               (comando: npm run programador)
#
# La portada se arma al construir y lee la base, así que DATABASE_URL tiene que
# estar disponible también al construir (EasyPanel pasa las variables del
# servicio como argumentos de construcción).

FROM node:24-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Primero las dependencias: si no cambian, EasyPanel reutiliza esta parte.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY . .

ARG DATABASE_URL
ARG DB_POOL_MAX
RUN DATABASE_URL="$DATABASE_URL" npm run build

ENV NODE_ENV=production
# Hora de Chile para los registros y el programador.
ENV TZ=America/Santiago
EXPOSE 3001
CMD ["npm", "start"]
