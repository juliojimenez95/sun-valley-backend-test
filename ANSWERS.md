2.1 NestJS
Pregunta 1: Diferencia entre Guard, Interceptor y Pipe
Guard
Determina si una solicitud tiene permiso para acceder a una ruta específica antes de que llegue al controlador. Se utiliza para autorización.

Caso de uso: Implementé un RolesGuard para asegurar que solo los usuarios con rol ADMIN puedan gestionar bodegas.

Interceptor
Ejecuta lógica adicional antes y después de que se procese la solicitud. Se utiliza para transformar respuestas o añadir comportamiento transversal.

Caso de uso: Un interceptor para estandarizar que todas las respuestas de la API tengan una estructura JSON consistente.

Pipe
Valida y transforma los datos de entrada (payload) antes de que lleguen al controlador.

Caso de uso: ValidationPipe junto con class-validator para asegurar que el SKU de los productos cumpla estrictamente con el formato de mayúsculas y longitud requerido.


Pregunta 2: Identificación de errores y versión corregida
Errores identificados en el código original:

Inyección SQL: Se concatenan valores directamente en el string de la consulta ('${body.email}'), lo cual es una falla crítica de seguridad.
Manejo inadecuado de excepciones: Lanzar un Error genérico no permite que NestJS gestione el código de estado HTTP adecuado. Debe usarse ConflictException.
Contraseña en texto plano: La contraseña se guarda sin hashear, violando los requerimientos de seguridad básicos.
Ausencia de tipado: El uso de any impide la validación automática de datos mediante DTOs.

Versión corregida:
typescript@Post('/users')
async create(@Body() createUserDto: CreateUserDto) {
  const { email, password, name } = createUserDto;

  // Verificación de existencia previa
  const existingUser = await this.usersService.findOneByEmail(email);
  if (existingUser) {
    throw new ConflictException('El correo electrónico ya está registrado');
  }

  // Hashing de seguridad y persistencia
  const hashedPassword = await bcrypt.hash(password, 10);
  return this.usersService.create({
    name,
    email,
    password: hashedPassword,
  });
}

Pregunta 3: Ciclo de vida de una solicitud en NestJS
El flujo que sigue una petición desde que entra hasta que retorna la respuesta:

Request — Entrada de la solicitud.
Middleware — Pre-procesamiento (ej. logs o parsing).
Guards — Validación de permisos y autenticación.
Interceptors (Pre-controller) — Lógica previa a la ejecución del controlador.
Pipes — Validación y transformación del DTO.
Controller / Service — Ejecución de la lógica de negocio.
Interceptors (Post-controller) — Transformación de la respuesta.
Exception Filters — Captura de errores si los hay.
Response — Envío del resultado al cliente.


Pregunta 4: Manejo global de excepciones
Para estandarizar las respuestas de error se implementa un GlobalExceptionFilter. Este filtro captura cualquier HttpException y devuelve siempre la misma estructura.
Implementación:
typescriptimport {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    response.status(status).json({
      statusCode: status,
      message: exception.message || 'Error interno del servidor',
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
Registro global en main.ts:
typescriptapp.useGlobalFilters(new GlobalExceptionFilter());
Estructura de respuesta estandarizada:
json{
  "statusCode": 400,
  "message": "Detalle del error",
  "timestamp": "2024-03-20T10:00:00Z",
  "path": "/api/v1/resource"
}
Esto asegura que el cliente siempre reciba el mismo formato, facilitando el manejo de errores en el frontend.

Pregunta 5: Scopes DEFAULT vs REQUEST
ScopeComportamientoDEFAULTSingleton. NestJS crea una única instancia del proveedor para toda la aplicación.REQUESTSe crea una instancia nueva por cada solicitud entrante.
¿Cuándo usar REQUEST scope?
Solo cuando se necesita acceder a datos específicos de la solicitud (como el objeto Request) directamente en el constructor del servicio.
Implicaciones en rendimiento:
El scope REQUEST reduce el rendimiento global de la API, ya que genera mayor carga de trabajo para el Garbage Collector al crear y destruir objetos constantemente. Por eso DEFAULT es la opción preferida en la mayoría de los casos.

2.2 PostgreSQL y Prisma
Pregunta 6: Optimización de consulta lenta
Consulta problemática:
sqlSELECT * FROM orders
WHERE LOWER(customer_email) = 'cliente@empresa.com'
  AND status = 'pending'
  AND created_at > NOW() - INTERVAL '30 days';
Análisis del problema:
El uso de LOWER() sobre la columna customer_email impide que PostgreSQL utilice índices convencionales (Index Scan), forzando un escaneo completo de la tabla (Sequential Scan).
Propuestas de optimización:

Índice funcional — Crear un índice basado en la función aplicada:

sqlCREATE INDEX idx_orders_email_lower ON orders (LOWER(customer_email));

Índice compuesto y parcial — Si las consultas suelen filtrarse por pedidos pendientes, cubrir también status y created_at:

sqlCREATE INDEX idx_orders_pending ON orders (LOWER(customer_email), created_at)
WHERE status = 'pending';

Pregunta 7: Problema N+1
Ocurre cuando el ORM ejecuta una consulta para obtener una lista (1) y luego ejecuta una consulta adicional por cada registro para obtener sus relaciones (N).
Cómo se produce:
typescriptconst movimientos = await prisma.movement.findMany(); // 1 consulta

for (const mov of movimientos) {
  // Se ejecuta 1 consulta por cada movimiento → N consultas adicionales
  const producto = await prisma.product.findUnique({ where: { id: mov.productId } });
}
Cómo se resuelve — Eager Loading con include:
typescriptconst movimientos = await prisma.movement.findMany({
  include: { product: true }, // Resuelto con un JOIN en una sola operación
});

Pregunta 8: Transacciones ACID
ACID garantiza que una operación de base de datos sea:

Atómica — Todo o nada: si una operación falla, ninguna se aplica.
Consistente — Los datos siempre pasan de un estado válido a otro.
Aislada — Las operaciones concurrentes no se interfieren entre sí.
Duradera — Una vez confirmada, la operación persiste aunque ocurra un fallo del sistema.

Escenario de riesgo en inventario:
Al registrar una Salida de Stock, si se guarda el movimiento pero ocurre un error antes de actualizar el saldo lógico, el inventario quedaría descuadrado sin ningún registro del error.
Solución con Prisma:
typescriptawait prisma.$transaction(async (tx) => {
  // 1. Registrar el movimiento de salida
  await tx.movement.create({
    data: { productId, warehouseId, quantity, type: 'EXIT' },
  });

  // 2. Descontar el stock del producto
  await tx.product.update({
    where: { id: productId },
    data: { stock: { decrement: quantity } },
  });
});
// Si cualquiera de las dos operaciones falla, ninguna se aplica.

Pregunta 9: Índices Parciales
Se utilizan para indexar únicamente una parte de la tabla basándose en una condición, lo que ahorra espacio en disco y mejora la velocidad de actualización.
Ejemplo DDL:
sqlCREATE INDEX idx_bodegas_activas
ON "Warehouse" (ubicacion)
WHERE estado = 'ACTIVO';
Beneficio:
El índice es más pequeño y rápido porque ignora todos los registros de bodegas inactivas, que raramente se consultan. Esto se traduce en búsquedas más veloces y menor costo de mantenimiento del índice.

2.3 Diseño de API y Seguridad
Pregunta 10: Autenticación con JWT
Flujo completo:

El cliente envía sus credenciales (email + password).
El servidor las valida contra la base de datos.
Si son correctas, firma un Access Token con una clave secreta (JWT_SECRET).
El cliente almacena el token y lo envía en cada petición mediante el header Authorization: Bearer <token>.
El servidor verifica la firma del token sin consultar la base de datos (stateless).

Access Token vs Refresh Token:
Access TokenRefresh TokenDuraciónCorta (ej. 15 min)Larga (ej. 7 días)PropósitoAutorizar peticiones a la APIObtener nuevos Access TokensRiesgo si se filtraBajo (expira pronto)Mayor (debe guardarse de forma segura)
¿Por qué usar ambos?
El Access Token de vida corta minimiza el riesgo si es interceptado. El Refresh Token permite mantener la sesión activa sin pedir credenciales constantemente, y puede ser revocado individualmente para cerrar sesiones de forma selectiva.

Pregunta 11: Idempotencia en HTTP
Es la capacidad de una operación de ser ejecutada múltiples veces sin cambiar el resultado más allá de la primera aplicación.
Métodos idempotentes por definición: GET, PUT, DELETE.
Problema con POST mal diseñado:
Si un usuario envía dos veces un registro de Salida de Mercancía por un error de conexión, se duplicaría el descuento del stock, generando inconsistencias en el inventario.
Soluciones:

Implementar un header Idempotency-Key único por operación, almacenado en caché para detectar duplicados.
Validar en el backend que no existan movimientos idénticos en un margen de tiempo muy corto para el mismo producto y bodega.


Pregunta 12: Vulnerabilidades comunes y mitigación
#VulnerabilidadMitigación en NestJS1Inyección SQLUsar Prisma, que parametriza todas las consultas por defecto.2Exposición de datos sensiblesclass-transformer con @Exclude() para nunca retornar el hash de contraseña en la respuesta.3Fuerza BrutaRate Limiting en el endpoint de login (@nestjs/throttler).4XSSSanitización de entradas con class-validator y headers de seguridad con Helmet.5Broken Object Level Authorization (BOLA)Guards que verifican que un operador solo pueda actuar sobre su propia bodega asignada.

Pregunta 13: Principio de Responsabilidad Única (SRP)
Establece que una clase o servicio debe tener una sola razón para cambiar.
Ejemplo de violación:
typescript// ❌ ProductsService hace demasiadas cosas
@Injectable()
export class ProductsService {
  async createProduct(dto: CreateProductDto) { /* CRUD */ }
  async generatePdfReport() { /* Genera PDF */ }
  async sendLowStockAlert() { /* Envía email */ }
}
Este servicio tiene tres razones para cambiar: si cambia la lógica de productos, si cambia la librería de PDF, o si cambia el proveedor de correo.
Refactorización correcta:
typescript// ✅ Cada servicio tiene una sola responsabilidad

@Injectable()
export class ProductsService {
  async createProduct(dto: CreateProductDto) { /* Solo CRUD de productos */ }
}

@Injectable()
export class PdfService {
  async generateReport(data: any) { /* Solo generación de documentos */ }
}

@Injectable()
export class NotificationService {
  async sendLowStockAlert(product: Product) { /* Solo alertas y correos */ }
}