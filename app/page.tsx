"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { OutputData } from "@editorjs/editorjs";

// Importar el editor dinámicamente para evitar problemas con SSR
const Editor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[400px] flex items-center justify-center bg-gray-50 rounded-lg">
      <p className="text-gray-500">Cargando editor...</p>
    </div>
  ),
});

export default function Home() {
  const [editorData, setEditorData] = useState<OutputData | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveResponse, setSaveResponse] = useState<any>(null);

  const handleEditorChange = (data: OutputData) => {
    setEditorData(data);
  };

  const handleSavePublication = async () => {
    if (!editorData) {
      alert("No hay contenido para guardar");
      return;
    }

    setIsSaving(true);
    setSaveResponse(null);

    try {
      // Crear FormData para enviar todo junto
      const formData = new FormData();

      // 1. Agregar el contenido JSON como string
      formData.append("content", JSON.stringify(editorData));

      // 2. Buscar todas las imágenes que están en memoria
      const imageBlocks = editorData.blocks?.filter((block: any) => block.type === "image") || [];

      // 3. Agregar cada imagen como archivo File
      imageBlocks.forEach((block: any, index: number) => {
        const tempId = block.data?.file?._tempId;
        if (tempId && typeof window !== "undefined" && window.__editorImageFiles) {
          const file = window.__editorImageFiles.get(tempId);
          if (file) {
            formData.append(`image_${index}`, file);
          }
        }
      });

      // 4. Enviar todo al backend
      const response = await fetch("/api/publicacion", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();
      setSaveResponse(result);

      if (result.success) {
        alert("Publicación guardada correctamente. Revisa la consola para ver los detalles.");
      }
    } catch (error) {
      console.error("Error guardando publicación:", error);
      setSaveResponse({ success: false, error: "Error de conexión" });
      alert("Error al guardar la publicación");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen from-gray-50 to-gray-100 p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">POC - Editor de Noticias</h1>
          <p className="text-gray-600">Editor de texto enriquecido con Editor.js - Next.js 16 + TypeScript</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8 mb-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Editor de Contenido</h2>
            <div className="text-sm text-gray-600 mb-4 space-y-1">
              <p>
                <strong>Funcionalidades disponibles:</strong>
              </p>
              <ul className="list-disc list-inside ml-4 space-y-1">
                <li>Títulos (H1-H6)</li>
                <li>Párrafos con formato inline (negrita, cursiva, código)</li>
                <li>Listas ordenadas y desordenadas</li>
                <li>Imágenes (arrastra o pega desde URL)</li>
                <li>Citas</li>
                <li>Código con sintaxis</li>
                <li>Embeds (YouTube, Twitter, Instagram, etc.)</li>
                <li>Tablas</li>
                <li>Separadores</li>
                <li>Avisos/Warnings</li>
                <li>Checklists</li>
                <li>Resaltado de texto</li>
              </ul>
            </div>
          </div>

          <Editor onChange={handleEditorChange} />

          <div className="mt-6 flex gap-4">
            <button
              onClick={handleSavePublication}
              disabled={!editorData || isSaving}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-semibold py-3 px-8 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
            >
              {isSaving ? "Guardando..." : "Guardar Publicación"}
            </button>
            {editorData && (
              <div className="text-sm text-gray-600 flex items-center">
                {editorData.blocks?.filter((b: any) => b.type === "image").length || 0} imagen(es) detectada(s)
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Datos del Editor (JSON)</h2>
            <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-[500px] text-xs font-mono">
              {editorData ? JSON.stringify(editorData, null, 2) : "// Escribe algo en el editor para ver los datos"}
            </pre>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-8">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Respuesta del Backend</h2>
            <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-[500px] text-xs font-mono">
              {saveResponse
                ? JSON.stringify(saveResponse, null, 2)
                : "// Haz clic en 'Guardar Publicación' para ver la respuesta"}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
