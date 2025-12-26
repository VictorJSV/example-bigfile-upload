# React + TypeScript + Vite

## Característica
A. Subida Directa (Sin Segmentación)
B. Subida Reanudable (Con Segmentación)

## Tolerancia a Fallos
A. Baja. Si la conexión se interrumpe, la subida falla por completo y debe empezar de nuevo desde 0%.
B. Alta. Si la conexión falla, se reanuda desde el último segmento completado.

## Tiempo Límite (Timeout)
A. Riesgo Alto. Las conexiones HTTP tienen límites de tiempo. Subir un archivo de 50GB podría exceder ese límite y provocar un fallo.
B. Riesgo Bajo. Cada chunk es una solicitud rápida que se completa dentro del límite de tiempo.

## Uso de Memoria
A. El servidor necesita almacenar el archivo completo en el buffer o en memoria temporal mientras lo recibe.
B. El servidor solo necesita almacenar el chunk actual, optimizando el uso de recursos.