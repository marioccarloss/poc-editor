# Implementación Backend Go - Flujo de Subida Diferida

## Flujo Completo

```
1. Usuario agrega imagen -> Preview local (blob URL)
2. Usuario escribe contenido
3. Usuario hace clic en "Guardar Publicación"
4. Frontend envía FormData con:
   - content: JSON del editor (string)
   - image_0, image_1, ...: Archivos File
5. Backend Go recibe todo junto
6. Backend guarda imágenes en S3/disco
7. Backend reemplaza URLs temporales por URLs reales
8. Backend guarda publicación en BD
```

---

## Contrato de la API

### Endpoint Principal

```
POST /api/publicacion
Content-Type: multipart/form-data
```

### Body (FormData)

| Campo     | Tipo   | Descripción                               |
| --------- | ------ | ----------------------------------------- |
| `content` | string | JSON serializado del contenido del editor |
| `image_0` | File   | Primera imagen (si existe)                |
| `image_1` | File   | Segunda imagen (si existe)                |
| `image_N` | File   | N-ésima imagen (si existe)                |

### Ejemplo del JSON en `content`

```json
{
  "time": 1699123456789,
  "blocks": [
    {
      "type": "header",
      "data": {
        "text": "Título de la noticia",
        "level": 1
      }
    },
    {
      "type": "paragraph",
      "data": {
        "text": "Primer párrafo..."
      }
    },
    {
      "type": "image",
      "data": {
        "file": {
          "url": "blob:http://localhost:3000/abc123",
          "_tempId": "temp_1699123456789_abc123",
          "_fileName": "foto.jpg",
          "_fileSize": 245670
        },
        "caption": "Descripción de la imagen"
      }
    }
  ],
  "version": "2.28.2"
}
```

### Respuesta Esperada

```json
{
  "success": true,
  "message": "Publicación guardada correctamente",
  "data": {
    "id": 123,
    "content": {
      "time": 1699123456789,
      "blocks": [
        {
          "type": "image",
          "data": {
            "file": {
              "url": "https://mi-bucket.s3.amazonaws.com/uploads/1699123456789-foto.jpg"
            },
            "caption": "Descripción de la imagen"
          }
        }
      ]
    },
    "imagesUploaded": 2,
    "imageUrls": [
      "https://mi-bucket.s3.amazonaws.com/uploads/1699123456789-foto.jpg",
      "https://mi-bucket.s3.amazonaws.com/uploads/1699123456790-portada.png"
    ]
  }
}
```

---

## Implementación en Go

### Opción 1: Con Gin Framework + Disco Local

```go
package main

import (
    "encoding/json"
    "fmt"
    "log"
    "net/http"
    "path/filepath"
    "time"

    "github.com/gin-gonic/gin"
)

// Estructura del contenido del editor
type EditorBlock struct {
    Type string                 `json:"type"`
    Data map[string]interface{} `json:"data"`
}

type EditorContent struct {
    Time    int64         `json:"time"`
    Blocks  []EditorBlock `json:"blocks"`
    Version string        `json:"version"`
}

// Respuesta de la API
type PublicationResponse struct {
    Success        bool          `json:"success"`
    Message        string        `json:"message"`
    Data           PublicationData `json:"data"`
}

type PublicationData struct {
    ID             int           `json:"id"`
    Content        EditorContent `json:"content"`
    ImagesUploaded int           `json:"imagesUploaded"`
    ImageURLs      []string      `json:"imageUrls"`
}

func savePublicationHandler(c *gin.Context) {
    // 1. Obtener el JSON del contenido
    contentStr := c.PostForm("content")
    if contentStr == "" {
        c.JSON(http.StatusBadRequest, gin.H{
            "success": false,
            "error":   "No se envió el contenido",
        })
        return
    }

    // 2. Parsear el JSON
    var content EditorContent
    if err := json.Unmarshal([]byte(contentStr), &content); err != nil {
        c.JSON(http.StatusBadRequest, gin.H{
            "success": false,
            "error":   "JSON inválido: " + err.Error(),
        })
        return
    }

    log.Printf("Contenido recibido: %d bloques", len(content.Blocks))

    // 3. Procesar las imágenes
    form, err := c.MultipartForm()
    if err != nil {
        c.JSON(http.StatusBadRequest, gin.H{
            "success": false,
            "error":   "Error al leer formulario",
        })
        return
    }

    imageURLs := make([]string, 0)
    imageIndex := 0

    // 4. Guardar cada imagen y mapear URLs
    for imageIndex < len(content.Blocks) {
        fieldName := fmt.Sprintf("image_%d", imageIndex)
        files := form.File[fieldName]

        if len(files) > 0 {
            file := files[0]

            // Validar tipo de archivo
            ext := filepath.Ext(file.Filename)
            allowedExts := map[string]bool{
                ".jpg": true, ".jpeg": true, ".png": true,
                ".gif": true, ".webp": true,
            }

            if !allowedExts[ext] {
                c.JSON(http.StatusBadRequest, gin.H{
                    "success": false,
                    "error":   fmt.Sprintf("Tipo de archivo no permitido: %s", ext),
                })
                return
            }

            // Generar nombre único
            filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)
            uploadPath := filepath.Join("uploads", filename)

            // Guardar archivo
            if err := c.SaveUploadedFile(file, uploadPath); err != nil {
                c.JSON(http.StatusInternalServerError, gin.H{
                    "success": false,
                    "error":   "Error al guardar imagen",
                })
                return
            }

            // URL pública
            publicURL := fmt.Sprintf("https://mi-servidor.com/%s", uploadPath)
            imageURLs = append(imageURLs, publicURL)

            log.Printf("Imagen guardada: %s (%s)", file.Filename, publicURL)

            // 5. Reemplazar URL temporal por URL real en el bloque correspondiente
            blockIndex := imageIndex
            if blockIndex < len(content.Blocks) && content.Blocks[blockIndex].Type == "image" {
                if fileData, ok := content.Blocks[blockIndex].Data["file"].(map[string]interface{}); ok {
                    fileData["url"] = publicURL
                    // Limpiar metadatos temporales
                    delete(fileData, "_tempId")
                    delete(fileData, "_fileName")
                    delete(fileData, "_fileSize")
                }
            }
        }

        imageIndex++
    }

    // 6. Guardar en base de datos (simulado)
    publicationID := int(time.Now().Unix())

    // Aquí guardarías en tu BD:
    // db.Save(&Publication{Content: content, UserID: userID})

    log.Printf("Publicación guardada con ID: %d", publicationID)

    // 7. Responder
    c.JSON(http.StatusOK, PublicationResponse{
        Success: true,
        Message: "Publicación guardada correctamente",
        Data: PublicationData{
            ID:             publicationID,
            Content:        content,
            ImagesUploaded: len(imageURLs),
            ImageURLs:      imageURLs,
        },
    })
}

func main() {
    r := gin.Default()

    // Configurar límite de tamaño (10MB)
    r.MaxMultipartMemory = 10 << 20

    // Ruta principal
    r.POST("/api/publicacion", savePublicationHandler)

    // Servir archivos estáticos
    r.Static("/uploads", "./uploads")

    log.Println("Servidor corriendo en :8080")
    r.Run(":8080")
}
```

---

### Opción 2: Con AWS S3

```go
package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "io"
    "log"
    "net/http"
    "path/filepath"
    "time"

    "github.com/aws/aws-sdk-go/aws"
    "github.com/aws/aws-sdk-go/aws/session"
    "github.com/aws/aws-sdk-go/service/s3"
    "github.com/gin-gonic/gin"
)

// Función auxiliar para subir a S3
func uploadToS3(file io.Reader, filename, contentType string) (string, error) {
    sess := session.Must(session.NewSession(&aws.Config{
        Region: aws.String("us-east-1"),
    }))

    svc := s3.New(sess)

    // Leer contenido del archivo
    buf := new(bytes.Buffer)
    buf.ReadFrom(file)

    // Generar key único
    key := fmt.Sprintf("uploads/%d-%s", time.Now().UnixNano(), filename)

    // Subir a S3
    _, err := svc.PutObject(&s3.PutObjectInput{
        Bucket:      aws.String("mi-bucket"),
        Key:         aws.String(key),
        Body:        bytes.NewReader(buf.Bytes()),
        ContentType: aws.String(contentType),
        ACL:         aws.String("public-read"),
    })

    if err != nil {
        return "", err
    }

    // Retornar URL pública
    url := fmt.Sprintf("https://mi-bucket.s3.amazonaws.com/%s", key)
    return url, nil
}

func savePublicationWithS3Handler(c *gin.Context) {
    // 1. Obtener contenido
    contentStr := c.PostForm("content")
    if contentStr == "" {
        c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": "No content"})
        return
    }

    var content EditorContent
    if err := json.Unmarshal([]byte(contentStr), &content); err != nil {
        c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": err.Error()})
        return
    }

    // 2. Procesar imágenes
    form, _ := c.MultipartForm()
    imageURLs := make([]string, 0)

    for i := 0; i < len(content.Blocks); i++ {
        fieldName := fmt.Sprintf("image_%d", i)
        files := form.File[fieldName]

        if len(files) > 0 {
            file := files[0]

            // Abrir archivo
            f, err := file.Open()
            if err != nil {
                c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
                return
            }
            defer f.Close()

            // Subir a S3
            s3URL, err := uploadToS3(f, file.Filename, file.Header.Get("Content-Type"))
            if err != nil {
                c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
                return
            }

            imageURLs = append(imageURLs, s3URL)

            // Actualizar URL en el bloque
            if content.Blocks[i].Type == "image" {
                if fileData, ok := content.Blocks[i].Data["file"].(map[string]interface{}); ok {
                    fileData["url"] = s3URL
                    delete(fileData, "_tempId")
                    delete(fileData, "_fileName")
                    delete(fileData, "_fileSize")
                }
            }

            log.Printf("Imagen subida a S3: %s", s3URL)
        }
    }

    // 3. Guardar en BD
    // db.Save(...)

    c.JSON(http.StatusOK, gin.H{
        "success": true,
        "message": "Publicación guardada",
        "data": gin.H{
            "content":        content,
            "imagesUploaded": len(imageURLs),
            "imageUrls":      imageURLs,
        },
    })
}
```

---

## Pruebas

1. Ejecuta el frontend Next.js:

   ```bash
   npm run dev
   ```

2. Agrega contenido en el editor y arrastra 2-3 imágenes

3. Haz clic en "Guardar Publicación"

4. Revisa la consola del terminal. Verás algo como:

   ```
   Contenido recibido: 5 bloques
   Imagen guardada: foto.jpg (https://...)
   Imagen guardada: portada.png (https://...)
   Publicación guardada con ID: 1699123456
   ```

5. Revisa el panel "Respuesta del Backend" en el navegador

---

## Validaciones Importantes

### 1. Validar Tipo MIME Real

```go
import "net/http"

func validateImageType(file multipart.File) bool {
    buffer := make([]byte, 512)
    _, err := file.Read(buffer)
    if err != nil {
        return false
    }

    contentType := http.DetectContentType(buffer)
    file.Seek(0, 0) // Reset file pointer

    allowedTypes := []string{
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
    }

    for _, t := range allowedTypes {
        if t == contentType {
            return true
        }
    }
    return false
}
```

### 2. Validar Tamaño

```go
maxSize := int64(5 * 1024 * 1024) // 5MB
if file.Size > maxSize {
    return errors.New("archivo demasiado grande")
}
```

### 3. Sanitizar Nombres

```go
import (
    "regexp"
    "strings"
)

func sanitizeFilename(filename string) string {
    // Remover caracteres peligrosos
    reg := regexp.MustCompile(`[^a-zA-Z0-9._-]`)
    safe := reg.ReplaceAllString(filename, "_")

    // Limitar longitud
    if len(safe) > 100 {
        ext := filepath.Ext(safe)
        safe = safe[:100-len(ext)] + ext
    }

    return strings.ToLower(safe)
}
```

---

## Estructura de Base de Datos Sugerida

```sql
CREATE TABLE publicaciones (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_publicaciones_user ON publicaciones(user_id);
CREATE INDEX idx_publicaciones_content ON publicaciones USING GIN(content);
```

---

## Ventajas de Este Flujo

- Mejor experiencia de usuario: preview inmediato sin esperas
- Una sola petición HTTP al final
- Implementación más simple en el frontend
- Transaccional: si falla algo, no hay imágenes huérfanas
- Fácil de implementar en el backend

---

## Notas Adicionales

- Las imágenes se guardan en memoria temporal (Map en window) solo durante la edición
- Al recargar la página se pierde todo (es un POC)
- En producción podrías agregar autosave a BD cada X segundos
- Considera usar un job queue (RabbitMQ, Redis) para procesar imágenes en background
- Para optimización, usa goroutines para subir múltiples imágenes en paralelo

---

Lee el archivo `app/api/publicacion/route.ts` para ver el mock completo funcionando.
