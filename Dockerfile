# --- Etapa 1: Build ---
FROM node:20-alpine AS builder
WORKDIR /app

# Copiamos lo mínimo para instalar y generar Prisma
COPY package*.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./
COPY tsconfig*.json ./

RUN npm install
RUN npx prisma generate

# Copiamos el resto y COMPILAMOS
COPY . .
RUN npm run build

# VERIFICACIÓN: Esto imprimirá en tu terminal la estructura de carpetas
# Si el archivo no está aquí, el build fallará antes de llegar a producción
RUN ls -R dist/

# --- Etapa 2: Runtime ---
FROM node:20-alpine AS production
WORKDIR /app

# Copiamos todo el contenido del builder para asegurar consistencia
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules/
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma/
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/entrypoint.sh ./

RUN chmod +x ./entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["./entrypoint.sh"]
# Usamos la ruta relativa que es más segura dentro de WORKDIR /app
CMD ["node", "dist/src/main.js"]