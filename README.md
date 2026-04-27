# ⏱ TimeFlow — Instrucciones de instalación

## Estructura del proyecto
```
timeflow/
├── index.html
├── manifest.json
├── sw.js
├── style.css
├── app.js
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

---

## PASO 1 — Subir a GitHub

1. Ve a **github.com** e inicia sesión
2. Clic en **"New repository"** (botón verde)
3. Nombre: `timeflow`
4. Visibilidad: **Public**
5. NO marques ninguna casilla adicional
6. Clic en **"Create repository"**
7. En la página siguiente, clic en **"uploading an existing file"**
8. Arrastra TODOS los archivos de esta carpeta (incluyendo la carpeta `icons/`)
9. Escribe un mensaje: `Initial commit`
10. Clic en **"Commit changes"**

---

## PASO 2 — Publicar en Netlify

1. Ve a **netlify.com** e inicia sesión con GitHub
2. Clic en **"Add new site" → "Import an existing project"**
3. Selecciona **GitHub**
4. Elige el repositorio `timeflow`
5. Deja todo por defecto y clic en **"Deploy site"**
6. Netlify te dará una URL como `timeflow-abc123.netlify.app` → **copia esta URL**

---

## PASO 3 — Actualizar Google Cloud Console

1. Ve a **console.cloud.google.com**
2. Selecciona tu proyecto `TimeFlow`
3. Ve a **APIs y servicios → Credenciales**
4. Clic en tu cliente OAuth
5. En **"Orígenes de JavaScript autorizados"** reemplaza `https://TU-SITIO.netlify.app` con tu URL real
6. En **"URIs de redireccionamiento autorizados"** agrega también la misma URL
7. Clic en **Guardar**

---

## PASO 4 — Instalar como app en tu teléfono

### Android (Chrome):
1. Abre tu URL de Netlify en Chrome
2. Aparecerá un banner "Agregar a pantalla de inicio" — toca **Instalar**
3. Si no aparece: menú ⋮ → "Agregar a pantalla de inicio"

### iPhone (Safari):
1. Abre tu URL en Safari
2. Toca el botón compartir 📤
3. Selecciona **"Agregar a pantalla de inicio"**
4. Toca **Agregar**

---

## PASO 5 — Instalar como app en PC

### Chrome / Edge:
1. Abre tu URL en el navegador
2. En la barra de direcciones verás un ícono de instalación 💻
3. Clic en **"Instalar"**
4. La app se abre en ventana propia, sin barra del navegador

---

## Sincronización entre dispositivos

Cada vez que guardes una sesión, los datos se escriben en tu Google Drive en un archivo llamado `timeflow-data.json`. Al abrir la app desde cualquier dispositivo, se leen los datos más recientes automáticamente.
