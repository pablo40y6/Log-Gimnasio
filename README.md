# Powerlifting Log plano para GitHub Pages

Esta versión está pensada para subir archivos uno a uno desde GitHub web, sin carpetas.

## Archivos que debes subir al repo
- index.html
- styles.css
- main.js
- render.js
- parser.js
- effort.js
- utils.js
- storage.js

Todos van en la **raíz** del repositorio.

## Activar GitHub Pages
1. Sube todos los archivos anteriores al repo.
2. Ve a **Settings > Pages**.
3. En **Build and deployment**, elige **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/root`.
5. Guarda.

## Notas
- Los datos se guardan en el navegador con `localStorage`.
- Puedes exportar e importar JSON para backup o para mover datos.
- Si dejas vacío el campo de RPE observado, usa el objetivo parseado:
  - `@5` = RPE 5
  - `3-4` = RIR medio 3.5
