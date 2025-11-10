"use client";

import { useEffect, useRef, useState } from "react";
import EditorJS, { OutputData } from "@editorjs/editorjs";
import Header from "@editorjs/header";
import List from "@editorjs/list";
import Paragraph from "@editorjs/paragraph";
import Image from "@editorjs/image";
import Quote from "@editorjs/quote";
import Code from "@editorjs/code";
import Embed from "@editorjs/embed";
import Table from "@editorjs/table";
import Delimiter from "@editorjs/delimiter";
import Warning from "@editorjs/warning";
import Checklist from "@editorjs/checklist";
import Marker from "@editorjs/marker";
import InlineCode from "@editorjs/inline-code";

// Extender window para guardar archivos de imágenes
declare global {
  interface Window {
    __editorImageFiles?: Map<string, File>;
  }
}

interface EditorProps {
  onChange?: (data: OutputData) => void;
  initialData?: OutputData;
}

export default function Editor({ onChange, initialData }: EditorProps) {
  const editorRef = useRef<EditorJS | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!editorRef.current) {
      const editor = new EditorJS({
        holder: "editorjs",
        placeholder: "Escribe tu noticia aquí...",
        data: initialData,
        tools: {
          header: {
            class: Header,
            inlineToolbar: true,
            config: {
              placeholder: "Escribe un título",
              levels: [1, 2, 3, 4, 5, 6],
              defaultLevel: 2,
            },
          },
          paragraph: {
            class: Paragraph,
            inlineToolbar: true,
          },
          list: {
            class: List,
            inlineToolbar: true,
            config: {
              defaultStyle: "unordered",
            },
          },
          image: {
            class: Image,
            config: {
              uploader: {
                /**
                 * Previsualiza la imagen localmente (blob URL)
                 * NO sube al servidor hasta que se haga clic en "Guardar Publicación"
                 */
                uploadByFile(file: File) {
                  return new Promise((resolve) => {
                    // Crear URL local temporal para previsualizar
                    const blobUrl = URL.createObjectURL(file);

                    // ID único temporal para identificar la imagen
                    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

                    // Guardar el File real para enviarlo después al hacer POST
                    if (typeof window !== "undefined") {
                      if (!window.__editorImageFiles) {
                        window.__editorImageFiles = new Map();
                      }
                      window.__editorImageFiles.set(tempId, file);
                    }

                    resolve({
                      success: 1,
                      file: {
                        url: blobUrl,
                        // Metadatos para recuperar el archivo después
                        _tempId: tempId,
                        _fileName: file.name,
                        _fileSize: file.size,
                      },
                    });
                  });
                },
                uploadByUrl(url: string) {
                  return new Promise((resolve) => {
                    // URLs externas se mantienen tal cual
                    resolve({
                      success: 1,
                      file: {
                        url: url,
                      },
                    });
                  });
                },
              },
            },
          },
          quote: {
            class: Quote,
            inlineToolbar: true,
            config: {
              quotePlaceholder: "Escribe una cita",
              captionPlaceholder: "Autor de la cita",
            },
          },
          code: {
            class: Code,
            config: {
              placeholder: "Escribe código aquí",
            },
          },
          embed: {
            class: Embed,
            config: {
              services: {
                youtube: true,
                twitter: true,
                instagram: true,
                codepen: true,
                vimeo: true,
              },
            },
          },
          table: {
            class: Table,
            inlineToolbar: true,
            config: {
              rows: 2,
              cols: 3,
            },
          },
          delimiter: Delimiter,
          warning: {
            class: Warning,
            inlineToolbar: true,
            config: {
              titlePlaceholder: "Título",
              messagePlaceholder: "Mensaje",
            },
          },
          checklist: {
            class: Checklist,
            inlineToolbar: true,
          },
          marker: {
            class: Marker,
          },
          inlineCode: {
            class: InlineCode,
          },
        },
        onChange: async () => {
          if (onChange && editorRef.current) {
            const data = await editorRef.current.save();
            onChange(data);
          }
        },
        onReady: () => {
          setIsReady(true);
        },
      });

      editorRef.current = editor;
    }

    return () => {
      if (editorRef.current && typeof editorRef.current.destroy === "function") {
        editorRef.current.destroy();
        editorRef.current = null;
      }
    };
  }, []);

  return (
    <div className="w-full">
      <div
        id="editorjs"
        className="prose max-w-none bg-white rounded-lg shadow-sm border border-gray-200 p-6 min-h-[400px]"
      />
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75">
          <div className="text-gray-500">Cargando editor...</div>
        </div>
      )}
    </div>
  );
}
