# POC Editor de Noticias - Next.js 16 + Editor.js

Prueba de concepto de un editor de texto enriquecido para crear noticias estilo diario, construido con Next.js 16, TypeScript y Editor.js.

## Características

- Next.js 16 con TypeScript
- Editor.js con todas las funcionalidades
- Visualización en tiempo real del JSON
- Endpoint API de ejemplo para enviar datos
- Interfaz moderna con Tailwind CSS

## Funcionalidades del Editor

El editor incluye las siguientes herramientas:

- **Títulos** - H1 a H6
- **Párrafos** - Con formato inline (negrita, cursiva, código)
- **Listas** - Ordenadas y desordenadas
- **Imágenes** - Subida por archivo o URL
- **Citas** - Con autor
- **Código** - Con sintaxis highlighting
- **Embeds** - YouTube, Twitter, Instagram, Vimeo, etc.
- **Tablas** - Editables
- **Separadores** - Líneas divisorias
- **Avisos** - Mensajes de advertencia
- **Checklists** - Listas de tareas
- **Resaltado** - Marcador de texto
- **Código inline** - Dentro de párrafos

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## Estructura del Proyecto

```
poc-editor/
├── app/
│   ├── api/
│   │   └── poc/
│   │       └── add/
│   │           └── route.ts      # API endpoint POST /api/poc/add
│   ├── page.tsx                  # Página principal con el editor
│   └── globals.css               # Estilos globales + Editor.js
├── components/
│   └── Editor.tsx                # Componente del editor
└── package.json
```

## API Endpoint

### POST /api/poc/add

Recibe los datos del editor en formato JSON.

**Request Body:**

```json
{
  "time": 1234567890,
  "version": "2.28.0",
  "blocks": [
    {
      "type": "header",
      "data": {
        "text": "Título de la noticia",
        "level": 2
      }
    },
    {
      "type": "paragraph",
      "data": {
        "text": "Contenido del párrafo..."
      }
    }
  ]
}
```

**Response:**

```json
{
  "success": true,
  "message": "Datos recibidos correctamente",
  "receivedAt": "2025-11-07T...",
  "blocksCount": 2,
  "data": { ... },
  "id": "abc123"
}
```

## Nota sobre Imágenes

Actualmente, las imágenes se manejan localmente con `URL.createObjectURL()`. En producción, deberías:

1. Crear un endpoint de subida de imágenes
2. Guardar las imágenes en un servicio de almacenamiento (S3, Cloudinary, etc.)
3. Retornar la URL permanente
4. Actualizar la configuración del plugin Image en `components/Editor.tsx`

## Tecnologías Utilizadas

- [Next.js 16](https://nextjs.org/)
- [TypeScript](https://www.typescriptlang.org/)
- [Editor.js](https://editorjs.io/)
- [Tailwind CSS](https://tailwindcss.com/)

## Licencia

MIT
