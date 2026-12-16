# VLP CORE PLG

Plugin de Vlp Core para Discord Phoenix con [Sunbird](https://sunbird.tools/).

## Qué hace

* **Música juntos en directo**: quien crea la sala comparte lo que suena en su Spotify o YouTube Music, y los demás lo oyen aunque no tengan cuenta. **Todos los de la sala pueden pausar, saltar y cambiar de canción** (lo que se cambia suena igual para todos).
* **Cola compartida**: pestaña «Cola» de Vlp Core. Todos pueden añadir y quitar canciones, **mezclando Spotify y YouTube Music**, reordenarlas y ponerlas al instante. La cola se **guarda con el código de la sala** (90 días sin usar): vuelve a entrar con el mismo código, o desde «Tus salas», y sigue ahí.
* **Reproductor encima de tu perfil**: portada, canción, barra de tiempo, botones y control de volumen (solo aparece cuando suena algo o estás en una sala).
* **Invitar a cualquiera**: clic derecho en una persona › Invitar a escuchar conmigo.
* **Unirse**: clic derecho en la invitación › Unirse a la sala, o `/vlp unirse CÓDIGO`.
* **Chats flotantes**: botón ⧉ en cada chat (barra de arriba y junto a los emojis), o clic derecho › Abrir chat flotante.
* **Tienda Vlp**: decoraciones de avatar, placas de nombre, efectos de perfil y estilos de nombre con **Usar** en vez de precio.
* **GIF en tu perfil, gratis**: foto de perfil y banner animados. Solo los ven quienes tienen este plugin; a tu cuenta de Discord no se le cambia nada.
* **Misma cuenta**: si Vlp Core tiene abierta otra cuenta de Discord, te ofrece pasarla a la tuya con un clic.
* Los cambios de accesorios y GIF llegan **en directo** a los demás usuarios del plugin (normalmente en 1-2 segundos).

## Comandos

| Comando | Qué hace |
|---|---|
| `/vlp menu` | Abre el menú (salas, tienda, accesorios), igual que el icono de los cascos |
| `/vlp tienda` | Abre la Tienda Vlp |
| `/vlp accesorios` | Elige decoración, placa o efecto de perfil |
| `/vlp cola ENLACE` · `/vlp siguiente` | Añade una canción a la cola (enlace de Spotify o YouTube Music) · salta a la siguiente |
| `/vlp crear` · `/vlp unirse CÓDIGO` · `/vlp salir` · `/vlp abrir` | Salas y panel de música |
| `/vlp diagnostico` | Dice qué parte del plugin funciona y qué falla (para pasártelo si algo no va) |
| `/vlpdev` | **Solo admins.** Panel de desarrollo en directo: estado de la app, errores, tiempo real, tu GIF |

Atajo: **Ctrl+Alt+M** abre el menú. En los ajustes del plugin (Ajustes › Sunbird) hay un interruptor para poner un botón de Vlp Core bajo Inicio.

## Cómo funciona la música compartida

El audio lo reproduce una sola persona (el anfitrión) y lo oyen todos; los demás no necesitan cuenta. Pausar, saltar, la cola y «Ponerla ahora» funcionan desde cualquiera de la sala: se lo piden al anfitrión. Si el anfitrión se va, el siguiente continúa por donde iba. Para que suene una canción de Spotify o de YouTube Music, **el anfitrión debe tener sesión iniciada en ese servicio**.

## Qué necesitas

* Windows con Discord Phoenix y Sunbird, **los dos actualizados**.
* Para la música, los chats flotantes, los GIF y ponerte accesorios: la app Vlp Core **0.8.0 o más nueva** abierta en la bandeja ([descargar](https://github.com/naroko585-rgb/vlp-core-releases/releases/latest)) y con la sesión iniciada. El plugin habla con ella en `http://127.0.0.1:47833`, solo dentro de tu PC.
* Para ver los accesorios de los demás basta con el plugin.

## Instalar

En Discord: Ajustes › Sunbird › Plugins › Instalar desde URL y pega:

```
https://raw.githubusercontent.com/naroko585-rgb/VLP-CORE-PLG/main/vlp-core.js
```

También puedes descargar `vlp-core.js` e instalarlo con Instalar desde archivo.

## Si algo no funciona

1. Escribe `/vlp diagnostico`. Cada parte sale con ✔ o ✖.
2. **Aviso rojo "patch off on this Discord build"** en Ajustes › Sunbird: tu Sunbird apagó un parche porque no encaja con tu versión de Discord. Actualiza Sunbird y Discord Phoenix. Mientras tanto usa `/vlp menu` o Ctrl+Alt+M.
3. **La app no responde**: ábrela desde la bandeja. Si abre su propio Discord, está en *modo clásico*: el plugin te ofrecerá pasarla a modo Phoenix.
4. **Accesorios o GIF no se guardan**: inicia sesión en la ventana de Vlp Core.

## Admins

Para ser admin, pon tu ID de Discord (sale en `/vlp diagnostico`) en `ADMIN_IDS` al principio de `vlp-core.js`:

```js
const ADMIN_IDS = ["123456789012345678"];
```

Es una comodidad, no seguridad: el panel solo enseña datos de tu propio plugin.

## Permisos que pide

* `http`: hablar con Vlp Core en tu PC, mostrar portadas y leer los accesorios elegidos (servidor de perfiles de Vlp Core).
* `discord`: enviar la invitación por MD, leer tu nombre y avatar, leer el catálogo de la tienda, subir tu GIF como emoji a un servidor tuyo y poner los accesorios en los perfiles y mensajes que recibes.
* `gateway`: poner los accesorios también en lo que llega en directo (mensajes nuevos, miembros, lista de MD).
