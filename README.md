🚀 Sun Valley - Inventory Management API
Este proyecto es una solución robusta para la gestión de inventarios, desarrollada con el ecosistema de NestJS y Prisma. Está diseñada bajo principios de escalabilidad, seguridad y facilidad de despliegue mediante contenedores.

🛠️ Stack Tecnológico
Framework: NestJS (Node.js)

ORM: Prisma 7.5.0 (Última versión estable)

Base de Datos: PostgreSQL

Infraestructura: Docker & Docker Compose

Documentación: Swagger UI (OpenAPI 3.0)

Seguridad: JWT (JSON Web Tokens) & Bcrypt para hashing.

📦 Guía de Despliegue Rápido
La aplicación utiliza un entorno dockerizado para garantizar la paridad entre desarrollo y producción.

1. Requisitos Previos
Docker y Docker Compose instalados.

Configurar archivo .env a partir del .env.template:
```bash
cp .env.template .env
```

2. Levantar el Entorno
Ejecute el siguiente comando para construir e iniciar los contenedores. El entrypoint automatizado se encargará de ejecutar las migraciones y el seeding de la base de datos:

```bash
docker-compose up --build -d
```

La aplicación estará disponible una vez que el proceso de inicio finalice.


📖 Documentación de la API
La API cuenta con documentación interactiva autogenerada. Puede realizar pruebas de los endpoints directamente desde el navegador:

👉 URL: http://localhost:3000/api/docs

🔑 Credenciales de Prueba (Seed)
Para validar los endpoints protegidos, utilice el siguiente usuario pre-cargado:

Email: admin@sunvalley.com
Password: admin123

⚙️ Decisiones Técnicas y Solución de Problemas
Migración a Prisma 7: Se implementó el nuevo estándar de configuración mediante prisma.config.ts, centralizando la gestión de esquemas, datasources y el proceso de seeding.

Docker Multi-stage: El Dockerfile está optimizado para separar la etapa de compilación de la de ejecución, reduciendo el peso de la imagen final y mejorando la seguridad.

Estructura de Salida: Se configuró el punto de entrada en dist/src/main.js para asegurar que el contenedor ejecute correctamente el código transpilado de TypeScript en entornos Linux/Docker.
