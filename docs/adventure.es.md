# Aventura de entrenadores

[English](adventure.md) · [Español](adventure.es.md)

La aventura es un reto privado de Kanto para un jugador, junto al catálogo público y el carrito de demostración. Cada entrenador recibe 1.000 créditos ficticios una vez, compra Pokémon para su colección y guarda un equipo ordenado de hasta seis miembros. El primero inicia el combate. La vida y los PP se recuperan al comenzar otra batalla; perder o abandonar no cuesta créditos.

[![Interfaz real del combate local](adventure.png)](adventure.png)

[Interfaz móvil](adventure-mobile.png) · [Tienda de entrenadores](catalog-trainer.png) · [Atlas de visitantes](catalog-visitor.png). Las capturas locales usan un catálogo de prueba y una cuenta ficticia.

[Líderes de gimnasio](gyms.png) · [Gimnasios en móvil](gyms-mobile.png). Cada gimnasio utiliza la paleta de su tipo y un PNG clásico de [los sprites de entrenadores de Pokémon Showdown](https://play.pokemonshowdown.com/sprites/trainers/). Las ilustraciones pertenecen a sus respectivos titulares. Si falla el retrato, el nombre del líder y los controles siguen disponibles.

[Centro Pokémon](center.png) · [PC de la colección](collection-pc.png)

## Acceso y despliegue

En el entorno local, aplica las migraciones y crea una invitación.

```sh
docker compose exec backend alembic upgrade head
docker compose exec backend python -m src.adventure.invitations --hours 72
# Opcional: revocar una invitación sin usar
# docker compose exec backend python -m src.adventure.invitations --revoke CODIGO
```

En producción, sigue el [manual de despliegue](deployment.md#server-paths-and-operation). Haz una copia de la base de datos, construye las imágenes y ejecuta `dc run --rm --no-deps backend alembic upgrade head` desde el directorio de la nueva versión antes de iniciar la API actualizada.

Entrega el código directamente al visitante. No lo publiques en el portfolio ni lo guardes en Git. Solo se almacena su resumen SHA-256. Las invitaciones caducan, admiten un registro y pueden revocarse antes de utilizarse. La creación se hace por CLI, sin endpoint público. Revocar una invitación no desactiva una cuenta ya creada.

Configura `ALLOWED_ORIGINS` con los orígenes exactos del frontend, incluido HTTPS. `ENVIRONMENT=production` activa cookies Secure. Las sesiones duran siete días, se guardan como resúmenes y utilizan cookies HttpOnly/SameSite=Strict limitadas a la API de la aventura. Las escrituras autenticadas requieren el token CSRF de `GET /session` o `GET /me`. Si no hay sesión, `GET /session` devuelve `null`. Las contraseñas usan scrypt con sal. Registro y login comparten límites persistentes de 20 intentos cada 15 minutos por conexión y nombre de usuario. Con el proxy actual el límite por conexión se comparte entre visitantes; no se confía en cabeceras reenviadas de IP. Esta versión no incluye recuperación de contraseña ni verificación de correo.

## Reglas y economía

En **Gimnasios**, enfoca una ciudad para ver quién la dirige. Pulsa una ciudad desbloqueada para combatir. En **Repeticiones** puedes elegir un combate terminado, avanzar o retroceder por turnos y activar o pausar la reproducción automática.

- En `/catalogo`, los visitantes exploran un atlas ilustrado con hasta tres Pokémon por lámina y precios ficticios en euros. Con sesión de entrenador puedes seleccionar una especie en las estanterías, consultar su ficha en el mostrador y añadirla al carrito. La tienda muestra 12 opciones por página en pantallas grandes y seis en móvil. La búsqueda, los filtros, el orden y la página se guardan en la URL.
- La tienda muestra inicialmente las 26 especies jugables. Desmarca «Solo jugables» para ver el catálogo completo, incluidas las especies no disponibles. Los precios y el filtro «Con mi saldo» usan los créditos del servidor. Confirma la compra completa en el carrito. Los carritos de visitante y de entrenador son independientes. Cada entrenador puede tener un ejemplar de cada especie. No hay intercambios ni pagos reales.
- Precio en créditos: `100 + 2 × máximo(0, suma de estadísticas base − 250)`, redondeado a decenas y con mínimo 100. Es independiente de los precios de demostración en euros y de su stock compartido. Es una política inicial que necesita pruebas de equilibrio.
- Aplica las migraciones `005` y `006` antes de actualizar la API. Los Pokémon nuevos y los ya comprados empiezan al nivel 50. Cada victoria, incluidas las revanchas, sube un nivel a todo el equipo del combate hasta el 56. El incremento se aplica al siguiente combate. Perder o retirarse no da niveles. Los gimnasios mantienen sus niveles 28, 34, 38, 42, 46 y 50.
- Guarda el equipo y abre **Centro Pokémon → Evoluciones**. Las tres familias iniciales evolucionan a los niveles 51 y 53. Pikachu puede evolucionar a Raichu al 52 y Eevee puede elegir entre Vaporeon, Jolteon y Flareon al 52. La evolución es permanente y opcional. Las etapas que se desbloquean a los niveles 51, 52 y 53 cuestan 50, 100 y 150 créditos ficticios respectivamente, aunque el Pokémon tenga un nivel superior. La confirmación muestra el saldo actual, el coste y el saldo restante. Conserva el nivel, el puesto en el equipo y el valor de venta original. El servidor rechaza duplicados y cambios durante un combate.
- Incluye daño físico/especial, bonificación por tipo propio, efectividad moderna con tipos dobles e inmunidades, velocidad, prioridad, precisión, PP, cambios y Forcejeo con retroceso. Los empates de velocidad/prioridad se resuelven al azar en el servidor. El rival elige el mayor daño estimado ajustado por precisión.
- Cada ataque muestra la probabilidad de su efecto. Solo puede aplicar un estado si causa daño y el objetivo sobrevive sin otro estado. El veneno resta 1/8 de los PS máximos al final del turno. La quemadura resta 1/16 y reduce el daño físico causado a la mitad. Ambos daños se redondean hacia abajo con un mínimo de 1. La parálisis reduce la velocidad a la mitad y tiene un 25 % de probabilidad de impedir el ataque sin gastar PP. Los tipos Veneno y Acero son inmunes al envenenamiento, Fuego evita la quemadura y Eléctrico evita la parálisis.
- Los estados persisten en reserva sin producir daño y se eliminan al comenzar otro combate. Megaagotar recupera la mitad del daño infligido, con un mínimo de 1 si hay daño y sin superar los PS máximos. No hay habilidades pasivas, objetos ni críticos. Consulta los movimientos y probabilidades en `backend/src/adventure/content.py`.
- Un Pokémon debilitado se sustituye por el siguiente sano según el orden del equipo. Cambiar voluntariamente consume el turno. Cuando no quedan PP se permite Forcejeo. Si ambos equipos caen a la vez, el entrenador pierde.
- Los seis gimnasios se desbloquean en orden. La primera victoria concede medalla y 150/200/250/300/350/400 créditos. Las revanchas permiten entrenar gratis sin repetir créditos. Una restricción única impide duplicar medallas y premios.

La venta desde la colección requiere confirmación y devuelve la mitad del precio original pagado, redondeada hacia abajo. El servidor retira el Pokémon de la colección y del equipo guardado. No se puede vender durante un combate activo. La confirmación del carrito valida todas las líneas y el saldo en una transacción; cualquier fallo revierte toda la compra. La migración `004` añade recibos persistentes por entrenador para compras y ventas. Repetir la misma petición tras perder una respuesta devuelve el recibo original sin volver a cobrar ni abonar. El borrador del carrito se guarda por entrenador en el navegador; no concede propiedad.

Cada gimnasio tiene su propio escenario en píxel. El retrato del líder, los PS y los estados de ambos equipos aparecen en el campo. Pulsa el número de turno para abrir el historial. En pantallas bajas en horizontal, los controles se sitúan a la derecha del campo. Al recargar se reanuda el combate. Al volver a los gimnasios se recupera la navegación. La opción de movimiento reducido omite la entrada y reproduce el resultado del turno de inmediato.

`/aventura` abre el Centro Pokémon con **Mi equipo** a la vista. Los enlaces a `/aventura?tab=team` llevan al mismo Centro. Si hay un combate activo, se reanuda al entrar.

Al pulsar **Curación**, el personaje se acerca al mostrador. La revisión del equipo guardado empieza al llegar. Si el personaje ya está allí o has activado el movimiento reducido, empieza de inmediato. La enfermera confirma el resultado en la propia escena y cada ficha muestra los PS, los PP totales y cualquier estado alterado. La consulta autenticada `GET /api/v1/adventure/recovery` usa la misma preparación que el siguiente combate y solo lee datos. El equipo se cura automáticamente al iniciar cada batalla. Si cambias el equipo, guarda o deshaz los cambios antes de volver a revisarlo.

El botón **Ayuda de aventura** (?) reúne los atajos y las reglas de combate. Para cambiar el orden, arrastra a tus Pokémon, usa las flechas de 44 px o pulsa Alt + flecha izquierda o derecha con el foco en una plaza. El primer Pokémon abre el combate. Los cambios se guardan al pulsar **Guardar equipo**. Al recargar se recupera el último orden guardado. Durante el combate se bloquean la edición y la revisión.

## Autoridad y recuperación

El PC organiza la colección en cajas de 30 plazas. Si quitas un Pokémon del equipo, también al arrastrarlo a la caja, **Enviar al PC** pide confirmación y mantiene al Pokémon en tu colección. **Cancelar** tiene el foco inicial. Al cerrar el PC se conserva el borrador. **Guardar equipo** actualiza el equipo y muestra el estado junto a los controles. Si falla la conexión, la aplicación comprueba el equipo guardado antes de permitir otro intento. **Vender** tiene su propia confirmación con el importe del reembolso y elimina al Pokémon de la colección.

El servidor calcula precios, saldo, propiedad, turnos y decisiones del rival. Las transacciones bloquean primero al entrenador para serializar operaciones. Cada batalla guarda su estado y revisión; un turno repetido o antiguo devuelve 409. Solo puede existir una batalla activa por entrenador. Se comprueba la propiedad al leer y modificar cada combate. Recargar o cerrar sesión conserva el progreso y la batalla.

El navegador representa los eventos del servidor y su estado final. Si se pierde una respuesta, recupera el estado antes de reintentar. El carrito de demostración no concede Pokémon para la aventura.

## Verificación

El indicador de turno abre el historial del combate, agrupado por turno resuelto y con el jugador o líder identificado en cada acción. El servidor guarda el historial dentro del estado de la batalla: se conserva al recargar y los turnos duplicados rechazados no añaden entradas. Los estados anteriores pueden recuperar su último turno guardado; los eventos sobrescritos no se pueden reconstruir.

Dentro de `/api/v1/adventure`, `POST /evolutions` requiere `pokemon_id`, `target_id`, el coste confirmado `cost` y un UUID `request_id`. La migración `006` amplía el registro de recibos para esta operación. La API comprueba el precio del servidor y el saldo disponible antes de cambiar la especie, cobrar y registrar el recibo en una sola transacción. Repetir la misma confirmación devuelve el recibo original. Volver a `005` conserva los recibos anteriores y bloquea los nuevos de evolución. La revisión del turno protege la subida de nivel y el bloqueo del entrenador serializa las evoluciones con compras y ventas. `GET /battles` devuelve diez resúmenes propios por página. Pasa el último identificador en `before` para consultar la página anterior. `GET /battles/{id}` permite reproducir los eventos guardados sin tirar los dados otra vez ni conceder premios. Las partidas anteriores conservan sus movimientos originales. Si faltan turnos, solo se muestran los eventos disponibles.

El 27 de diciembre de 2026 se verificó `0396973` en local. Pasaron 55 pruebas de Chromium y 29 pruebas unitarias del frontend. También pasaron 59 pruebas seleccionadas de la API y el backend con bases de datos desechables. Las pruebas de navegador cubren registro, compras, persistencia del equipo, recarga del combate, cambios de idioma, anchos de 320/375/414/768/1280 px, primera victoria y desbloqueo, evolución con créditos, repeticiones, salida y entrada, y recuperación de un ataque ya registrado tras perder la respuesta. Una prueba reproducible con estadísticas reales de Kanto verifica una ruta asequible por los seis gimnasios.

Las pruebas deben ejecutarse únicamente en una base separada y migrada cuyo nombre comience por `adventure_test`. Vacían las tablas de aventura y escriben fixtures biológicos allí.

```sh
# Configura POSTGRES_DB=adventure_test_<sufijo> solo en el proceso de pruebas.
python -m unittest tests.test_adventure tests.test_effects -v
```

La prueba de navegador requiere también una base desechable y una invitación nueva:

```sh
PLAYWRIGHT_BASE_URL=http://localhost:5173 PLAYWRIGHT_ADVENTURE_CODE='<codigo-de-un-uso>' pnpm --dir frontend test:e2e
```

Sin esa variable se omite el registro de la aventura. `PLAYWRIGHT_CHANNEL=chrome` permite utilizar Chrome instalado en lugar de Chromium de Playwright. No guardes invitaciones ni trazas de Playwright en Git.

Se verifican transacciones reales de PostgreSQL, invitaciones, autenticación, CSRF/origen, compras concurrentes, precios calculados por servidor, propiedad del equipo, recuperación/revisión de combates y premios únicos. Los sprites proceden de [PokeAPI/sprites](https://github.com/PokeAPI/sprites). Pokémon y sus personajes pertenecen a sus respectivos titulares. Sigue siendo una demostración no comercial para portfolio.
