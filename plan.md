# Plan: Generador de Paleta de Colores

## Objetivo
Extraer colores predominantes de una imagen con códigos HEX listos para copiar.

## Alcance MVP (una sola página)
- Carga de imagen.
- Botón "Generar paleta".
- Lista de colores predominantes (ej. top 5/8).
- Copiar HEX individual.

## Flujo de usuario (1 paso)
1. Usuario sube imagen.
2. Ve paleta y copia colores.

## Requisitos funcionales
- Detectar colores dominantes.
- Mostrar muestra visual + código HEX.
- Permitir ajustar cantidad de colores.

## Requisitos no funcionales
- Procesamiento local y rápido.
- Resultado visual limpio y útil para diseño.
- Manejo de imágenes grandes con downscale previo.

## Implementación sugerida
- Leer píxeles con canvas.
- Reducir resolución antes de muestrear.
- Usar cuantización de color (k-means o median cut) con librería ligera.
- Ordenar por frecuencia.

## Criterios de aceptación
- Devuelve paleta coherente con la imagen.
- Cada color muestra HEX válido y copiable.
- No se bloquea con imágenes comunes.

## Tareas de ejecución
1. Diseñar UI de carga y paleta.
2. Implementar extracción/quantización.
3. Renderizar muestras + HEX.
4. Agregar copiar por color.
5. Probar con imágenes variadas.

