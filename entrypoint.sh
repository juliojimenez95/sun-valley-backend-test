#!/bin/sh
echo ">>> Ejecutando migraciones de Prisma..."
npx prisma migrate deploy --config prisma.config.ts

echo ">>> Ejecutando seeding de la base de datos..."
npx prisma db seed

echo ">>> Iniciando la aplicación..."
exec "$@"