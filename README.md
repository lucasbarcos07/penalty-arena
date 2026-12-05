# PENALTY ARENA

Videojuego web 3D de penales con identidad del fútbol uruguayo. Funciona en el navegador, sin descargas.

## Requisitos
- Node.js 20 o superior
- pnpm 10 (`npm install -g pnpm`)

## Puesta en marcha
```bash
pnpm install
pnpm dev          # abre http://localhost:5173
```

## Comandos
| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo del frontend |
| `pnpm build` | Compila para producción (`frontend/dist`) |
| `pnpm test` | Pruebas unitarias de todos los paquetes |
| `pnpm test:e2e` | Pruebas end-to-end (Playwright, escritorio y celular). La primera vez: `pnpm --filter @pa/frontend exec playwright install chromium` |
| `pnpm typecheck` | Verificación de tipos |
| `pnpm lint` | ESLint |

## Estructura
```
frontend/       React + Vite + React Three Fiber (interfaz y render 3D)
game-engine/    Física y reglas en TypeScript puro, deterministas (cliente y servidor)
shared/         Datos y tipos compartidos (clubes, camisetas)
backend/        Servidor Node + Socket.IO (Etapa 3)
database/       Migraciones de Supabase (Etapa 2)
documentation/  Arquitectura y motor del juego
```

Estado del proyecto: ver [PROJECT_STATUS.md](PROJECT_STATUS.md).
