# ERP Restaurante

Sistema web de gestión para restaurantes y negocios de alimentos y bebidas. El proyecto integra inventario, compras, recetas, catálogo comercial, pedidos, ventas, clientes, proveedores, usuarios y reportes en una aplicación Flask con una interfaz HTML, CSS y JavaScript.

> **Arquitectura de ambientes:** desarrollo utiliza SQL Server y producción utiliza Supabase PostgreSQL. La selección del motor se realiza mediante variables de entorno; no se deben compartir credenciales entre ambos ambientes.

## Tabla de contenido

- [Características](#características)
- [Arquitectura](#arquitectura)
- [Líneas comerciales](#líneas-comerciales)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos](#requisitos)
- [Configuración local: SQL Server](#configuración-local-sql-server)
- [Configuración de producción: Supabase PostgreSQL](#configuración-de-producción-supabase-postgresql)
- [Ejecución local](#ejecución-local)
- [Despliegue en Render](#despliegue-en-render)
- [Almacenamiento de imágenes](#almacenamiento-de-imágenes)
- [Autenticación y administrador inicial](#autenticación-y-administrador-inicial)
- [API](#api)
- [Base de datos](#base-de-datos)
- [Buenas prácticas de desarrollo](#buenas-prácticas-de-desarrollo)
- [Seguridad](#seguridad)

## Características

### Administración e inventario

- Gestión de productos e insumos.
- Clasificación de productos por tipo y categoría.
- Administración de unidades de medida.
- Registro y consulta de recetas y sus componentes.
- Gestión de compras y proveedores.
- Consulta de existencias y reportes de inventario.
- Cálculo y consulta de costos de productos.

### Catálogo comercial

- Administración de líneas comerciales y categorías.
- Artículos comerciales de tipo `PRODUCTO`, `MENU` y `COMBO`.
- Asociación de productos comerciales con productos del inventario.
- Configuración de categorías y componentes de menús.
- Precios por modalidad de servicio: `GENERAL`, `MESA`, `LLEVAR` y `DOMICILIO`.
- Historial de precios.
- Carga y almacenamiento de imágenes del catálogo mediante Supabase Storage.

### Pedidos y ventas

- Creación y consulta de pedidos.
- Selección de cliente y dirección para pedidos a domicilio.
- Modalidades de servicio para mesa, llevar y domicilio.
- Configuración de productos, menús y combos desde el catálogo comercial.
- Registro y consulta de ventas.
- Consulta de indicadores e historial de pedidos y ventas.

### Líneas comerciales

- **Desayunos**
- **Almuerzos**
- **Comidas rápidas**
- **Licorera / Bebidas**, que puede incluir licores, gaseosas, otras bebidas y mecato.

Cada línea comercial mantiene sus propios archivos de interfaz y lógica de pedido. Los servicios generales de catálogo, clientes, pedidos y ventas se reutilizan desde el backend.

### Administración y reportes

- Gestión de usuarios y perfiles.
- Gestión de clientes y direcciones.
- Gestión de proveedores.
- Módulo administrativo de pagos.
- Dashboard con resumen diario de pedidos, facturación y ventas.
- Top 10 de productos, menús y combos por línea comercial.
- Reportes de inventario, ventas y costos.
- Exportación de información a Excel cuando el módulo lo permite.

## Arquitectura

La aplicación utiliza una arquitectura por capas, con consultas SQL directas y servicios de negocio en Python.

```text
Navegador
   │
   ▼
Frontend: HTML + CSS + JavaScript ES Modules
   │
   ▼
Flask: Routes / Blueprints (/api)
   │
   ▼
Services: reglas de negocio y consultas SQL
   │
   ▼
Database connection
   ├── Desarrollo: SQL Server (pyodbc)
   └── Producción: Supabase PostgreSQL (psycopg2)
```

- **Backend:** Python y Flask.
- **Frontend:** HTML, CSS y JavaScript modular; Flask sirve los archivos estáticos y las páginas.
- **SQL Server:** conexión mediante `pyodbc`.
- **PostgreSQL:** conexión mediante `psycopg2` con SSL.
- **Almacenamiento de imágenes:** Supabase Storage.
- **Exportaciones y documentos:** utilidades Python incluidas en los módulos correspondientes.

El proyecto no utiliza un ORM como capa principal de acceso a datos. Las rutas reciben las solicitudes HTTP y delegan las reglas de negocio a los servicios.

## Líneas comerciales

Las líneas comerciales se administran desde el Catálogo Comercial. No se deben codificar nombres de productos ni precios de venta directamente en los controladores JavaScript.

| Línea | Uso principal |
|---|---|
| Desayunos | Menús y productos configurados para desayunos. |
| Almuerzos | Menús y componentes configurados para almuerzos. |
| Comidas rápidas | Menús, combos y adicionales de comidas rápidas. |
| Licorera / Bebidas | Productos individuales como licores, gaseosas, bebidas y mecato. |

El tipo de inventario (`RECETA`, `LICORES`, `BEBIDAS`, `MECATO`, entre otros) es distinto del tipo de artículo comercial (`PRODUCTO`, `MENU` o `COMBO`) y de la categoría comercial. Mantener esta separación evita mezclar reglas de inventario con la organización del catálogo.

## Estructura del proyecto

```text
erp_restaurante/
├── README.md
├── .gitignore
└── backend/
    ├── app.py
    ├── config.py
    ├── init_admin.py
    ├── requirements.txt
    ├── constants/
    ├── database/
    │   ├── connection.py
    │   └── db_objects.py
    ├── routes/          # Endpoints Flask / Blueprints
    ├── services/        # Reglas de negocio y consultas
    ├── models/          # Modelos del proyecto
    ├── utils/           # Seguridad, respuestas, Excel y utilidades
    └── frontend/
        ├── index.html
        ├── pages/       # Pantallas HTML
        ├── js/          # Controladores y modelos JavaScript
        ├── css/         # Estilos
        └── assets/      # Imágenes e iconos
```

## Requisitos

El entorno virtual incluido en el paquete revisado fue creado con **Python 3.13.7**. Para reproducir el entorno de desarrollo, utilizar Python 3.13.x.

Para trabajar localmente en Windows se requiere:

- Python 3.13.x.
- SQL Server accesible desde el equipo.
- Microsoft ODBC Driver 17 for SQL Server (o ajustar `DB_DRIVER` al nombre del controlador ODBC instalado).
- Git.
- Visual Studio Code (recomendado) u otro editor.

Las dependencias Python están declaradas en `backend/requirements.txt`.

No se requiere Node.js ni un proceso de compilación del frontend: los archivos JavaScript se cargan como módulos ES desde Flask.

## Configuración local: SQL Server

### 1. Crear el entorno virtual

Desde PowerShell, ubicarse en la carpeta del proyecto y ejecutar:

```powershell
cd backend
py -3.13 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Si PowerShell bloquea la activación del entorno virtual, revisar la política de ejecución de scripts del usuario o activar el entorno desde una terminal compatible.

### 2. Crear el archivo de variables de entorno

Crear `backend/.env`. Este archivo es local y no debe subirse al repositorio.

Ejemplo para SQL Server con autenticación integrada de Windows:

```dotenv
ENV=development
FLASK_ENV=development
DB_ENGINE=sqlserver
DB_DRIVER=ODBC Driver 17 for SQL Server
DB_SERVER=localhost
DB_DATABASE=erp_restaurante
SECRET_KEY=REEMPLAZAR_POR_UN_SECRETO_LARGO_Y_ALEATORIO
```

Si se utiliza autenticación SQL en lugar de autenticación integrada de Windows, agregar:

```dotenv
DB_USER=USUARIO_SQL_SERVER
DB_PASSWORD=CONTRASENA_SQL_SERVER
```

La conexión actual utiliza autenticación integrada cuando no están configurados conjuntamente `DB_USER` y `DB_PASSWORD`. `DB_SERVER` debe contener el nombre del servidor o la instancia que corresponda al equipo.

### 3. Verificar la base de datos

La base SQL Server debe estar creada y debe contener el esquema y las tablas requeridas por la aplicación. El código centraliza los nombres de tablas en `backend/database/db_objects.py`.

El paquete revisado no incluye scripts DDL ni migraciones para crear automáticamente toda la estructura de la base de datos. Antes de conectar una instalación nueva, preparar la base de datos utilizando el esquema y respaldo correspondientes al proyecto.

## Configuración de producción: Supabase PostgreSQL

La conexión de producción utiliza PostgreSQL mediante `psycopg2`, SSL y el esquema `restobar`.

Configurar estas variables en el entorno de despliegue (por ejemplo, Render):

```dotenv
ENV=production
FLASK_ENV=production
DB_ENGINE=postgres
DB_HOST=HOST_POSTGRESQL
DB_NAME=NOMBRE_BASE_DATOS
DB_USER=USUARIO_POSTGRESQL
DB_PASSWORD=CONTRASENA_POSTGRESQL
DB_PORT=6543
SECRET_KEY=REEMPLAZAR_POR_UN_SECRETO_LARGO_Y_ALEATORIO
```

Utilizar los valores de conexión proporcionados por Supabase. El puerto `6543` corresponde al valor predeterminado definido por este proyecto; si la conexión suministrada utiliza otro puerto, configurar el valor correspondiente en `DB_PORT`.

**Importante sobre `DATABASE_URL`:** aunque `config.py` puede utilizar la presencia de `DATABASE_URL` para detectar PostgreSQL, la implementación actual de `database/connection.py` construye la conexión usando `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` y `DB_PORT`. Por tanto, no asumir que configurar únicamente `DATABASE_URL` es suficiente para conectar la base de datos.

La base PostgreSQL debe tener preparado el esquema `restobar` y las tablas requeridas por la aplicación. La conexión establece `search_path=restobar`.

## Ejecución local

Después de configurar `backend/.env` y preparar SQL Server:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python app.py
```

Abrir en el navegador:

```text
http://127.0.0.1:5000
```

El backend sirve las páginas, archivos JavaScript, hojas de estilo y recursos del frontend. Las rutas de API se publican bajo el prefijo `/api`.

## Despliegue en Render

Configuración de referencia para un servicio web de Python:

| Configuración | Valor |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn app:app` |

Configurar en Render las variables de producción indicadas en [Configuración de producción: Supabase PostgreSQL](#configuración-de-producción-supabase-postgresql), además de las variables de Supabase Storage cuando se utilice la carga de imágenes.

La aplicación reconoce el entorno de Render mediante `RENDER_SERVICE_ID`. Para producción también se recomienda establecer `ENV=production` y `FLASK_ENV=production`.

La configuración CORS de `backend/app.py` contiene orígenes permitidos explícitos. Si cambia el dominio público de Render o se separa el frontend en otro dominio, revisar y actualizar esa lista.

## Almacenamiento de imágenes

El servicio `backend/services/storage_service.py` utiliza Supabase Storage para guardar las imágenes del Catálogo Comercial. Las variables admitidas son:

```dotenv
SUPABASE_URL=URL_DEL_PROYECTO_SUPABASE
SUPABASE_SECRET_KEY=CLAVE_SECRETA_DE_SUPABASE
SUPABASE_STORAGE_BUCKET=productos
```

El código también admite `SUPABASE_SERVICE_ROLE_KEY` como alternativa a `SUPABASE_SECRET_KEY`. El bucket predeterminado configurado en el servicio es `productos`.

Las claves secretas de Supabase deben permanecer únicamente en variables de entorno del servidor. Nunca deben incluirse en JavaScript del navegador ni en el repositorio.

## Autenticación y administrador inicial

La autenticación utiliza sesiones de Flask y cookies. Las rutas protegidas validan la sesión antes de entregar información o ejecutar operaciones.

En el arranque de producción/Render, la aplicación ejecuta `init_admin()` para comprobar si ya existe un administrador activo. Si no existe, puede crear el administrador inicial usando:

```dotenv
ADMIN_INITIAL_USERNAME=USUARIO_ADMIN
ADMIN_INITIAL_NAME=Administrador
ADMIN_INITIAL_PASSWORD=CONTRASENA_SEGURA_DE_AL_MENOS_12_CARACTERES
```

La contraseña inicial debe tener al menos 12 caracteres. Si ya existe un administrador activo, el inicializador no crea otro ni modifica sus credenciales.

Definir una `SECRET_KEY` larga, aleatoria y exclusiva para cada ambiente. No utilizar valores de ejemplo ni la clave predeterminada del código en producción.

## API

Los Blueprints se registran bajo `/api`. Entre los grupos principales de endpoints se encuentran:

| Grupo | Prefijo / endpoints principales |
|---|---|
| Autenticación | `/api/login`, `/api/session`, `/api/logout` |
| Salud | `/api/health` y `/health` |
| Productos | `/api/productos` |
| Catálogo comercial | `/api/catalogo/lineas`, `/api/catalogo/categorias`, `/api/catalogo/items` |
| Configuración de menús | `/api/catalogo/items/.../configuracion-menu`, `/api/catalogo/menu-categorias/...` |
| Clientes | `/api/clientes` |
| Proveedores | `/api/proveedores` |
| Compras | `/api/compras` |
| Recetas | `/api/recetas` |
| Pedidos | `/api/pedidos` |
| Ventas | `/api/ventas` |
| Dashboard | `/api/dashboard` |
| Costos | `/api/costos` |
| Reportes | `/api/reportes` |
| Pagos | `/api/pagos` |
| Usuarios | `/api/usuarios` |

Consultar los archivos de `backend/routes/` para conocer los métodos HTTP, parámetros y permisos de cada endpoint.

## Base de datos

La aplicación utiliza SQL directo y mantiene una capa centralizada de conexión y nombres de tablas:

- `backend/config.py`: configuración general y selección del motor.
- `backend/database/connection.py`: conexiones SQL Server y PostgreSQL.
- `backend/database/db_objects.py`: nombres de las tablas utilizadas por los servicios.
- `backend/services/`: consultas y reglas de negocio.

Las diferencias de sintaxis entre SQL Server y PostgreSQL deben contemplarse en cada modificación. Probar los cambios en desarrollo (SQL Server) antes de desplegarlos a producción (Supabase PostgreSQL).

## Buenas prácticas de desarrollo

1. Trabajar desde la raíz del repositorio `erp_restaurante/`.
2. Mantener los módulos JavaScript de Desayunos, Almuerzos, Comidas rápidas y Licorera independientes.
3. Reutilizar servicios generales cuando la regla de negocio sea común.
4. Mantener precios y configuración comercial en el Catálogo Comercial; no codificar precios en JavaScript.
5. Aplicar validaciones en el backend, aunque exista validación equivalente en el frontend.
6. Verificar compatibilidad SQL Server/PostgreSQL al modificar consultas.
7. Ejecutar y validar primero en desarrollo antes de desplegar a producción.
8. Evitar cambios masivos en servicios compartidos cuando basta un ajuste puntual.

## Seguridad

- No subir `backend/.env`, archivos `.env`, contraseñas, claves privadas ni credenciales.
- No incluir entornos virtuales (`venv/`, `.venv/`) en Git.
- No publicar claves `SUPABASE_SECRET_KEY` o `SUPABASE_SERVICE_ROLE_KEY` en el frontend.
- Mantener `SECRET_KEY` fuera del código fuente.
- Utilizar credenciales distintas para desarrollo y producción.
- Revisar el historial Git antes de publicar el repositorio en una cuenta nueva: eliminar un archivo del último commit no lo elimina de los commits anteriores.

El archivo `.gitignore` del proyecto contiene reglas para excluir variables de entorno, entornos virtuales, cachés, logs, respaldos y archivos locales de bases de datos. Mantener esas reglas actualizadas.
