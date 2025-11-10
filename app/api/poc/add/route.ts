import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Aquí puedes procesar los datos del editor
    // Por ejemplo, guardarlos en una base de datos
    console.log('Datos recibidos del editor:', body);

    // Validar que tenga la estructura esperada de Editor.js
    if (!body.time || !body.blocks || !body.version) {
      return NextResponse.json(
        {
          success: false,
          error: 'Formato de datos inválido',
        },
        { status: 400 }
      );
    }

    // Simular procesamiento
    const processedData = {
      success: true,
      message: 'Datos recibidos correctamente',
      receivedAt: new Date().toISOString(),
      blocksCount: body.blocks.length,
      data: {
        version: body.version,
        time: body.time,
        blocks: body.blocks,
      },
      // En producción, aquí devolverías el ID del registro guardado
      id: Math.random().toString(36).substring(7),
    };

    return NextResponse.json(processedData, { status: 200 });
  } catch (error) {
    console.error('Error procesando la solicitud:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error interno del servidor',
      },
      { status: 500 }
    );
  }
}

// Opcional: Método GET para verificar que el endpoint existe
export async function GET() {
  return NextResponse.json({
    message: 'Endpoint POST /api/poc/add - Envía datos de Editor.js aquí',
    method: 'POST',
    contentType: 'application/json',
  });
}
