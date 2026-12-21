# Experimento: Bandoneon Workspace

Aplicacion para explorar el teclado de bandoneon, notas, arpegios y escalas.
En esta edicion no se muestran botones de acordes.
El codigo de la aplicacion esta en [bandoneon](./bandoneon/).

En escalas y arpegios mayores y menores, el pentagrama escribe las notas segun
la tonalidad elegida. Los botones de sostenidos y bemoles solo cambian los
nombres de las teclas negras.

## Abrir la aplicacion en Vivaldi

Instala Node.js 22 y, en una terminal de VS Code abierta en la carpeta
`experimento`, ejecuta:

```powershell
npm ci --prefix bandoneon
npm run dev
```

El primer comando instala las dependencias; solo necesitas repetirlo cuando
cambien. El segundo inicia Vite. Copia en Vivaldi la direccion que muestre la
terminal, normalmente `http://localhost:5173/`. Deja la terminal abierta
mientras uses la aplicacion; para detenerla, presiona `Ctrl+C` en la terminal.

No uses la opcion **Open with Live Server** sobre `index.html`: la aplicacion
necesita Vite para procesar Vue y TypeScript.

## Comprobaciones

Desde esta misma carpeta:

```powershell
npm run lint
npm test
npm run test:e2e
npm run build
```

Estos comandos comprueban el codigo, ejecutan las pruebas, prueban la aplicacion
en un navegador automatico y generan la version de produccion en
`bandoneon/dist`, respectivamente. Para ejecutar las pruebas de navegador por
primera vez, instala Chromium con `npx --prefix bandoneon playwright install chromium`.
GitHub ejecuta las mismas
comprobaciones antes de desplegar o al abrir una solicitud de cambios.
Mas detalles en la [guia local](./bandoneon/GUIA-LOCAL.md).
