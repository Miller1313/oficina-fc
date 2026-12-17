# Caos Corporativo 🪑⚽🏀🏒🏐

Juego 3D de deportes 3 vs 3 sobre sillas de oficina. Hecho para teléfonos Android (APK) y también se juega en el navegador de la PC o del iPhone.

- **Descargar la APK:** pestaña [Releases](../../releases/latest) → `OficinaFC.apk`
- **Jugar en el navegador:** https://miller1313.github.io/oficina-fc/

## Qué trae

- 4 deportes: fútbol, baloncesto (2 o 3 puntos), hockey sobre hielo y voleibol (3 toques, sin doble toque, carrito de gavetas desbocado).
- 3 escenarios: Oficina Central, Azotea al Atardecer y Sala de Servidores.
- Personajes, sillas y balones rediseñados, confeti, cámara con sacudida, papeles que vuelan.
- Equilibrio de silla: los choques te tumban y tienes que correr a buscar tu silla.
- Habilidades: Impulso, Turbo, Imán y Caos.
- **En línea:** salas con código de 6 letras, botón para invitar (WhatsApp o lo que tengas), chat con frases rápidas y chat de voz.
  - Hasta 6 personas; los puestos libres los ocupan bots, repartidos de forma pareja (4 personas = 2 + bot contra 2 + bot).
  - Empate al final → desempate de 1 minuto **sin bots** (si un equipo tiene menos personas se queda un bot para igualar) → muerte súbita: el próximo punto gana. Las personas nunca salen.
  - Si alguien se desconecta, un bot toma su lugar.

## Cómo funciona el modo en línea

El que crea la sala (anfitrión) simula el partido y manda el estado a los demás unas 20 veces por segundo. Los demás mandan sus controles. La conexión es directa entre teléfonos (WebRTC) y, si la red no lo permite, pasa por Firebase. Las salas, el chat y la señalización usan el mismo proyecto de Firebase de Cocotazo (`tablero-criollo`), con códigos de 6 letras para no chocar.

## Compilar

Cada `push` a `main` compila la APK (GitHub Actions → Releases) y publica la versión web en GitHub Pages.

Local:

```bash
npm install
npm run dev      # para probar en el navegador
npm run build    # genera dist/
```

## Controles en PC

WASD / flechas: mover · ESPACIO: acción / saque · SHIFT: impulso · 1/Q turbo · 2/E imán · 3/R caos

## Estructura

```
index.html           pantallas e interfaz
src/main.js          menús, salas, chat, voz, invitaciones
src/game/game.js     motor: simulación, IA de bots, red y dibujo
src/game/models.js   personajes, sillas, balones, porterías, carrito
src/game/arenas.js   escenarios
src/game/textures.js texturas generadas (canchas, balones, etiquetas)
src/net/             Firebase, transporte de partida, señalización y voz
scripts/patch-android.cjs  ajustes del proyecto Android (permisos, orientación, ícono)
```

## Agregar personajes y animaciones (sin tocar código)

1. Prepara el personaje en Mixamo (pose T, Skeleton LOD "No Fingers") y descárgalo como **FBX Binary, With Skin, T-pose**.
2. En GitHub entra a la carpeta **`public/personajes`** → **Add file → Upload files** → arrastra el `.fbx` → **Commit changes**.
3. Para animaciones: descárgalas de Mixamo como **FBX Binary, Without Skin, 30 fps** y súbelas igual a **`public/animaciones`**.
4. GitHub compila solo la APK nueva y la versión web (pestaña Actions, ~3 min).

Reglas de los nombres de las animaciones (el juego las reconoce por el nombre del archivo):

| Si el nombre contiene | Se usa para |
|---|---|
| `idle` | Postura base sentado (necesaria; ya está `sitting_idle.fbx`) |
| `clap`, `laugh` o cualquier otro nombre | Celebrar goles y emotes alegres |
| `disapproval`, `angry`, `yell`, `sad`, `defeat` | Cuando le meten gol y emotes de enojo |
| `thumb` | Emote 🤝 / pulgar arriba |

- **Precio en la tienda:** ponlo al final del nombre del archivo, por ejemplo `vaquero_3500.fbx` → aparece como "Vaquero" a 3.500 billetes. Sin precio, el primer personaje es gratis y los demás cuestan 3.000.
- Cada jugador usa el personaje que equipó en la tienda; los bots usan el personaje gratis.
- Todos deben ser riggeados en Mixamo para que compartan el mismo esqueleto.
- Mantén cada personaje por debajo de ~5.000 triángulos para que corra en teléfonos de gama baja.
- Para borrar uno: abre el archivo en GitHub → ⋯ → Delete file → Commit.
- En el juego, Ajustes → Personajes permite volver a los muñecos clásicos.


## Agregar sillas 3D

Igual que los personajes, pero en la carpeta `public/sillas/`:

1. En GitHub entra a `public/sillas` → **Add file → Upload files** y sube el `.glb` (también sirve `.gltf` o `.fbx`).
2. Ponle el precio al final del nombre: `gamer_4000.glb` → "Gamer", 4000 billetes. Sin precio cuesta 2000.
3. Guarda (Commit). Se compila sola y aparece en la tienda, pestaña **Sillas**.

El juego acomoda cada silla automáticamente: la gira para que el respaldo quede atrás, la escala para que el
cojín quede a la altura del personaje, la apoya en el piso y tiñe la tela del asiento con el color del equipo.
Recomendado: sillas low poly (menos de 5.000 triángulos, menos de 3 MB).

## Animaciones de pie (boxeo y guerra de almohadas)

- `public/animaciones/boxeo/`: guardia, jab, recto, gancho, upper, blockleft, head_hit, hit_to_body,
  adelante1/2, atras1, izquierda, derecha, caida, knocked1/2, levantarse, victory1/2, defeat.
  Las que terminan en 1 y 2 se reparten entre los personajes (unos usan la 1 y otros la 2).
- `public/animaciones/almohadas/`: sube aquí el golpe con almohada (Mixamo, de pie, "In Place").
  El nombre da igual (por ejemplo `almohadazo.fbx`); si la carpeta está vacía se usa el gancho del boxeo.
