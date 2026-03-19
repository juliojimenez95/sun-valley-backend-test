#!/bin/sh
echo ">>> Ejecutando migraciones de Prisma..."
npx prisma migrate deploy --config prisma.config.ts

echo ">>> Iniciando la aplicación..."
# Cambiamos la ruta a dist/src/main.js
exec node dist/src/main.js