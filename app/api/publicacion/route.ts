import { NextRequest, NextResponse } from "next/server";

/**
 * Endpoint principal: Recibe la publicación completa
 *
 * Flujo:
 * 1. Frontend envía FormData con:
 *    - Campo "content": JSON string del editor
 *    - Campos "image_0", "image_1", etc: archivos File de las imágenes
 *
 * 2. Backend debe:
 *    - Parsear el FormData
 *    - Guardar cada imagen (disco/S3)
 *    - Reemplazar las URLs temporales por las URLs reales
 *    - Guardar la publicación en BD
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    // 1. Obtener el JSON del contenido
    const contentString = formData.get("content") as string;
    if (!contentString) {
      return NextResponse.json({ success: false, error: "No se envió el contenido" }, { status: 400 });
    }

    const content = JSON.parse(contentString);

    // 2. Obtener todas las imágenes
    const images: Array<{ field: string; file: File }> = [];
    formData.forEach((value, key) => {
      if (key.startsWith("image_") && value instanceof File) {
        images.push({ field: key, file: value });
      }
    });

    console.log("\n--- Datos recibidos en el backend ---");
    console.log("\nContenido (JSON):");
    console.log(JSON.stringify(content, null, 2));
    console.log("\nImágenes recibidas:", images.length);

    for (const { field, file } of images) {
      console.log(`\n${field}:`);
      console.log(`  Nombre: ${file.name}`);
      console.log(`  Tipo: ${file.type}`);
      console.log(`  Tamaño: ${(file.size / 1024).toFixed(2)} KB`);
    }
    console.log("\n---\n");

    // 3. Guardar imágenes y obtener URLs (simulado)
    // En producción, el backend guardará en S3 o disco
    const imageUrls = new Map<string, string>();
    for (const { field, file } of images) {
      // Simular URL de S3
      const mockS3Url = `https://mi-bucket.s3.amazonaws.com/uploads/${Date.now()}-${file.name}`;
      imageUrls.set(field, mockS3Url);
    }

    // 4. Reemplazar URLs temporales por URLs reales en el JSON
    const processedContent = { ...content };
    if (processedContent.blocks) {
      processedContent.blocks = processedContent.blocks.map((block: any, index: number) => {
        if (block.type === "image" && block.data?.file?._tempId) {
          const imageField = `image_${index}`;
          const realUrl = imageUrls.get(imageField);

          if (realUrl) {
            return {
              ...block,
              data: {
                ...block.data,
                file: {
                  url: realUrl, // URL real de S3
                },
              },
            };
          }
        }
        return block;
      });
    }

    // 5. Simular delay de procesamiento
    await new Promise((resolve) => setTimeout(resolve, 800));

    // 6. RESPUESTA
    return NextResponse.json({
      success: true,
      message: "Publicación guardada correctamente",
      data: {
        id: Date.now(), // ID simulado
        content: processedContent,
        imagesUploaded: images.length,
        imageUrls: Array.from(imageUrls.values()),
      },
      _debug: {
        backend_notes: [
          "El backend Go recibió el FormData correctamente",
          "Parseó el JSON del contenido",
          "Recibió " + images.length + " imágenes como archivos File",
          "Simuló guardar en S3 y reemplazar URLs",
          "En producción: guardar en BD con las URLs reales",
        ],
      },
    });
  } catch (error) {
    console.error("Error procesando publicación:", error);
    return NextResponse.json({ success: false, error: "Error al procesar la publicación" }, { status: 500 });
  }
}
