import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool as any);
const prisma = new PrismaClient({ adapter });

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 10);

  // 1. Admin User
  await prisma.user.upsert({
    where: { email: 'admin@sunvalley.com' },
    update: {},
    create: {
      email: 'admin@sunvalley.com',
      name: 'System Administrator',
      password: hashedPassword,
      role: Role.ADMIN,
    },
  });
  console.log('✅ Admin user created');

  // 2. Warehouses
  const w1 = await prisma.warehouse.create({
    data: { name: 'Bodega Central', location: 'Av. Principal 123', maxCapacity: 5000, isActive: true },
  });
  const w2 = await prisma.warehouse.create({
    data: { name: 'Bodega Norte', location: 'Zona Norte Km 5', maxCapacity: 3000, isActive: true },
  });
  console.log('✅ 2 Warehouses created');

  // 3. Operator assigned to warehouse
  await prisma.user.create({
    data: {
      email: 'operador@sunvalley.com',
      name: 'Operario Central',
      password: await bcrypt.hash('operator123', 10),
      role: Role.OPERATOR,
      warehouseId: w1.id,
    },
  });
  console.log('✅ Operator user created and assigned');

  // 4. Products (no stock field)
  const products = [
    { sku: 'PROD0001', name: 'Guantes Industriales', unit: 'par', minStock: 10 },
    { sku: 'PROD0002', name: 'Casco Seguridad', unit: 'unidad', minStock: 5 },
    { sku: 'PROD0003', name: 'Botas de Seguridad', unit: 'par', minStock: 5, description: 'Talla estándar' },
    { sku: 'PROD0004', name: 'Chalecos Reflectivos', unit: 'unidad', minStock: 20 },
    { sku: 'PROD0005', name: 'Gafas de Protección', unit: 'unidad', minStock: 15 },
  ];

  for (const p of products) {
    await prisma.product.create({ data: p });
  }
  console.log('✅ 5 Products created');

  console.log('\n🎉 Seed executed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error in seed: ', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
