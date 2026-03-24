# --- Etapa 1: Build ---
FROM node:20-alpine AS builder
WORKDIR /app

# Copiar archivos de definición de dependencias
COPY package*.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./
COPY tsconfig*.json ./

# Instalar dependencias para el build
RUN npm install

# Generar el cliente de Prisma
RUN npx prisma generate

# Copiar el código fuente y compilar
COPY . .
RUN npm run build

# --- Etapa 2: Runtime ---
FROM node:20-alpine AS production
WORKDIR /app

# Establecer variable de entorno
ENV NODE_ENV=production

# Copiar solo lo necesario para la ejecución
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules/
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma/
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/entrypoint.sh ./

# Asegurar permisos del entrypoint
RUN chmod +x ./entrypoint.sh

# Exponer puerto
EXPOSE 3000

# Usar ENTRYPOINT para el script de inicio y CMD para el comando por defecto
ENTRYPOINT ["./entrypoint.sh"]
CMD ["node", "dist/src/main.js"]