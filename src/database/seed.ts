import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool as any);
const prisma = new PrismaClient({ adapter });

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 10);
  
  // 1. Create Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@sunvalley.com' },
    update: {},
    create: {
      email: 'admin@sunvalley.com',
      name: 'System Administrator',
      password: hashedPassword,
      role: Role.ADMIN,
    },
  });
  console.log('Seed: Created Admin user');

  // 2. Create 2 Warehouses
  const warehouse1 = await prisma.warehouse.upsert({
    where: { id: 'w1-id-static-uuid-1234567890ab' },
    update: {},
    create: {
      id: 'w1-id-static-uuid-1234567890ab',
      name: 'Bodega Central',
      location: 'Av Principal 123',
    },
  }).catch(async () => {
     // If upsert fails by ID usually because ID isn't unique indexed, let's use name finding or just create many
     return await prisma.warehouse.create({
       data: { name: 'Bodega Central', location: 'Av Principal 123' }
     });
  });

  const warehouse2 = await prisma.warehouse.upsert({
    where: { id: 'w2-id-static-uuid-1234567890cd' },
    update: {},
    create: {
      id: 'w2-id-static-uuid-1234567890cd',
      name: 'Bodega Norte',
      location: 'Norte 456',
    },
  }).catch(async () => {
    return await prisma.warehouse.create({
      data: { name: 'Bodega Norte', location: 'Norte 456' }
    });
  });
  console.log('Seed: Created 2 Warehouses');

  // 3. Create 5 Products
  const products = [
    { name: 'Producto A', price: 100, stock: 50 },
    { name: 'Producto B', price: 200, stock: 30 },
    { name: 'Producto C', price: 300, stock: 10 },
    { name: 'Producto D', price: 400, stock: 0 },
    { name: 'Producto E', price: 500, stock: 100 },
  ];

  for (const p of products) {
    await prisma.product.create({
      data: {
        name: p.name,
        price: p.price,
        stock: p.stock,
      }
    });
  }
  console.log('Seed: Created 5 Products');

  console.log('Seed executed successfully');
}

main()
  .catch((e) => {
    console.error('Error executing seed: ', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
