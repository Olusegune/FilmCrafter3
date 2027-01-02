# Guía de FilmCrafter

FilmCrafter convierte una historia en una película. Tú traes un guion, un logline o una idea; FilmCrafter la divide en planos, te ayuda a definir el reparto, los lugares y el estilo visual, crea las imágenes y el video con los modelos de IA que elijas, los revisa y exporta la película terminada o se la entrega a un montador. **Tu historia se conserva exactamente como la diste, cada generación muestra antes su precio y espera tu sí, y el trabajo elegido y bloqueado nunca se reemplaza.**

## Antes de empezar

- **Instalar** con el instalador `.exe` o `.msi`. El primer inicio prepara el motor (unos minutos, una sola vez).
- **Claves.** Abre **Ajustes** (el engranaje, o Ctrl+,). Las claves están agrupadas según para qué sirven: en **Imágenes y vídeo** necesitas un proveedor para crear cualquier cosa (Kie.ai es el inicio más fácil; fal, Google y BytePlus son los otros); los demás grupos son opcionales. Pega la clave y pulsa Guardar. Si quieres, elige un cerebro de IA para el Estudio del agente, la ayuda para escribir y la revisión de imágenes: OpenAI, Anthropic Claude, Google Gemini, OpenRouter o un modelo local de Ollama / LM Studio. ComfyUI se encarga aparte de las imágenes y el video locales. Las claves se guardan en el llavero del sistema, nunca en la carpeta de una película.

### El Estudio del agente y la prueba de la primera escena

Abre **Agente de IA** en el Estudio cuando quieras que FilmCrafter coordine la producción. Pega o conserva la historia, revisa el análisis opcional del guion y el perfil del oficio cinematográfico, y después crea el plan. La **Bandeja de producción** reúne las aprobaciones, los fallos, los trabajos inciertos y las solicitudes de revisión. Antes de registrar una revisión, se muestra una vista previa frente a las escenas y los planos afectados; el trabajo aprobado que no tiene relación sigue bloqueado.

La **Prueba de la primera escena** crea a propósito una sola escena antes que toda la película. Muestra las rutas de imagen y video seleccionadas, el número de planos, los medios que faltan y el costo estimado en la nube. Si las dos rutas visuales usan tus flujos de trabajo de ComfyUI en ejecución, **Crear la primera escena en local** puede seguir automáticamente de los fotogramas clave al video y reanudarse tras reiniciar la aplicación. Cualquier ruta en la nube abre el Estudio manual para ver el precio en vivo y dar una confirmación de un solo uso. **Preparar sonido y gráficos** guarda los requisitos de diálogo, música y efectos de sonido y crea títulos sugeridos como borradores desactivados. El audio de pago mantiene su propio precio y su confirmación de derechos. Cuando los elementos visuales están completos, **Crear vista previa local** exporta esa escena mediante la misma cadena de mezcla y superposiciones. Las escenas posteriores no se tocan hasta que apruebes la prueba.
- **Sin ninguna clave** puedes escribir y estructurar una película entera (historia, reparto, planos), traer tus propias imágenes y videos, editar la línea de tiempo y exportar, todo gratis.
- **Dinero.** Las imágenes y el video los cobra el proveedor. FilmCrafter muestra el precio de cada generación antes de empezar, y la hoja Plan y presupuesto (Ajustes) fija un límite. Si la revisión de imágenes está activada y encuentra un fallo grave en una imagen nueva, la imagen queda marcada y no se vuelve a crear sola; **Volver a hacerla con esta corrección…**, en la pestaña Fotograma clave, muestra antes el precio. La revisión en sí, cuando usa un cerebro de IA de pago, la cobra ese servicio.
- **Dónde viven las películas.** Cada película es una carpeta en `Documents\FilmCrafter` que puedes abrir, copiar y respaldar como cualquier otra. Para llevar una película entera a otro equipo, usa **Archivo > Guardar una copia en un solo archivo (.filmpack)…** (desde cualquier pantalla de la película): un solo archivo con la historia, el reparto, los planos, tus grabaciones y todas las imágenes y videos creados. Al abrir un `.filmpack` (haz doble clic o usa Archivo > Abrir película…) se desempaqueta como una película nueva junto a las demás y nunca sobrescribe ninguna. Los archivos guardados muestran el icono de película de FilmCrafter.

## Los pasos de una película

En la parte superior: **Historia, Reparto y mundo, Planos, Estudio, Exportar**. Cada uno muestra cuánto lleva avanzado y se pone verde al terminar; abajo están **Atrás / Siguiente** y una pista de una línea. El modo **Simple** va directo del reparto al estudio; el modo **Pro** añade el espacio de trabajo Planos.

## Tu primera película: la Guía

El botón **Guía** en la parte superior de cada película muestra el orden en que se hace una película y lo que cuesta cada paso, calculado a partir de lo que *esta* película ya tiene: **Tu historia, bloqueada; Tus propios materiales (opcional); Reparto y mundo; Voces; Planos (en modo Pro); Imágenes: prueba primero un plano; Video: prueba primero un plano; Sonido y música (opcional); Exportar.** Los pasos hechos aparecen marcados, el siguiente queda resaltado y **Llévame allí** abre esa parte de la aplicación (el paso Voces abre la pantalla Voz en off; el paso de sonido abre Sonido y música). Los pasos de imágenes y video muestran el precio en vivo de un plano de prueba. Una película nueva abre la Guía una vez por sí sola; después solo se abre cuando pulsas el botón.

![La Guía: el camino de la historia a la exportación, con las herramientas de acabado](img/guide-path.png)

La Guía solo lee y señala. Nada en ella crea ni compra nada: cada paso de pago muestra su propio precio y pregunta primero en el lugar donde ocurre.

**Consejo: prueba primero un plano.** Si su imagen, su boca y su voz están bien, los demás también lo estarán, y habrás gastado solo una pequeña parte del costo para saberlo.

## Inicio

![Inicio: tres formas de empezar, preajustes destacados con sus imágenes y las películas que estabas haciendo](img/home-new.png)

Inicio pregunta **¿Qué vas a crear hoy?** y ofrece tres formas de empezar.

- **Empezar desde una historia.** Suelta un guion en cualquier parte de la ventana (Fountain, texto, Markdown, PDF o Word), pulsa **Nueva película**, pulsa **Empezar desde una idea** o elige un archivo de historia. Tu historia se conserva tal como está.
- **Crear desde un preajuste.** **Explorar preajustes** muestra formatos ya preparados, con imágenes: microdramas verticales, cortos, videos explicativos, un corto animado, un documental, un cuento infantil, una animación bíblica o histórica, un estilo de libro ilustrado. En Inicio se muestran seis; **Ver todos los preajustes** busca y filtra los 37.
- **Seguir creando.** Tus películas son tarjetas con una imagen de la propia película (su primer fotograma clave elegido; una película sin ninguno muestra una franja lisa), su etapa, la forma del fotograma y el día. La última en la que trabajaste está marcada; con un clic continúas. Una lista larga muestra una pantalla y **Mostrar todo**. **Abrir proyecto…** encuentra una película que no esté en la lista. Los proyectos antiguos de videos musicales todavía se abren desde aquí.

![Todos los preajustes, con búsqueda y filtro por tipo](img/home-presets.png)

![Los detalles de un preajuste: qué configura y qué apila](img/home-preset-details.png)

La tarjeta de un preajuste abre sus detalles: qué configura (forma del fotograma, duración, estilo visual, actuación, color, montaje), qué otros preajustes apila y la promesa que importa: **empezar una película con un preajuste solo la configura. No se crea nada, no se compra nada y cada cambio se puede deshacer en Preajustes.**

**Configurar una película desde un preajuste.** **Empezar con este preajuste** abre la hoja Nueva película con la forma de fotograma del preajuste ya elegida y un cuadro **Configurar desde este preajuste**: la **duración** deseada, el **número de episodios** en un preajuste de serie y, en **Avanzado**, un estilo visual, actuación, montaje o preajuste de color distinto (cada uno se añade después del preajuste, así que manda el tuyo). Deja una opción en *Como el preajuste* y decide el preajuste.

![Configurar una película desde un preajuste: duración, episodios y las opciones avanzadas](img/newfilm-setup.png)

Al crear la película, todavía no cambia nada en ella. Tus elecciones se recuerdan con la película y, cuando ya tiene sus planos, abres **Preajustes** y las encuentras ya en la pila, listas para **Ver qué cambia**. La duración elegida se guarda como un preajuste propio que va al final; el número de episodios rellena el plan de la serie.

**La primera vez.** Si FilmCrafter se abre sin películas, pregunta una vez qué te gustaría crear (una película desde tu historia, un video corto con un preajuste, una película animada o abrir un proyecto existente). Cada respuesta lleva directamente allí; **Ahora no** lo cierra para siempre. **Ayúdame a elegir** en Inicio vuelve a preguntar cuando quieras. A quien ya tiene películas nunca se le pregunta.

![La pregunta del primer inicio](img/home-welcome.png)

**Primeros pasos y la película de muestra.** Mientras no tengas una clave y una película propia, Inicio muestra una lista corta. **Probarlo** prepara una película de muestra (una escena corta con bocetos etiquetados; sin claves, sin gastar nada). **Probar conexión** inicia sesión en tus proveedores y lee el saldo; nunca inicia un render. **Ocultar esta lista** la quita.

**Antes de renderizar.** En Exportar, **Crear una animática** muestra la película como sus imágenes fijas con tiempos y sonido, y **Crear paquete de revisión** escribe un zip cuyo `index.html` muestra cada plano con un cuadro de notas; la persona que revisa envía de vuelta las notas guardadas. No se sube nada. **¿Cuánto costará el resto de la película?** calcula lo que falta con tres niveles de modelo, un intento por plano, y dice qué partes no pudo cotizar.

**En cualquier parte.** Ctrl+K (Cmd+K en Mac) encuentra acciones en Inicio y en las pantallas de una película.

**Idioma.** Pulsa el globo en la parte superior de la pantalla de inicio y elige **English**, **Español**, **日本語**, **한국어** o **简体中文**. La misma opción está en Ajustes (el engranaje) → **Idioma**, que muestra las pantallas en inglés, español (Español), japonés (日本語), coreano (한국어) o chino simplificado (简体中文). Las pantallas, los nombres de preajustes y estilos visuales y esta guía están traducidos; algunos mensajes del motor y la barra de menús siguen en inglés. Lo que escribes nunca se traduce, y lo que se envía a los modelos de imagen y video se mantiene tal como estaba. Las imágenes de la guía muestran las pantallas en inglés.

## Nueva película

![Nueva película: ¿cómo empieza tu historia?](img/film/newfilm.png)

Di cómo empieza tu historia: un guion, una idea o logline, una sinopsis, un tratamiento o una escaleta de escenas. Después tráela: pégala o elige un archivo.

![Nueva película: el título, la forma del fotograma, la historia y lo que se encontró en ella](img/film/newfilm-story.png)

**Formato de imagen.** Elige la forma de la imagen antes de empezar: Scope (2.39:1) y 21:9 para cine, 16:9 panorámico, 4:3 clásico, 1:1 cuadrado, 4:5 o 3:4 retrato, 9:16 vertical para teléfonos o 9:21 ultraalto. Se dibuja a escala para que puedas verla, y puedes cambiarla cuando quieras desde el espacio de trabajo de la historia (el panel **Forma del fotograma** a la derecha) o desde el inspector del Estudio; las imágenes y el video que se creen a partir de entonces se piden con la nueva forma, y lo ya creado se queda como estaba.

Debajo de la historia ves lo que se encontró (escenas, personajes con diálogo, lugares, duración aproximada). **La historia se guarda exactamente como la diste**, y el archivo que elegiste se conserva intacto en la carpeta de la película.

**¿Qué tipo de película es?** Elige **Imagen real u otro**, **Anime**, **Dibujos animados 2D** o **3D estilizado**. Cada uno tiene una lista de estilos visuales con una imagen del elegido. Para acción real puedes dejarlo en **Decidir más tarde** y elegirlo en Reglas y estilo. La misma opción está en **Historia** para una película que ya tengas.

## El espacio de trabajo de la historia

![La historia: las escenas a la izquierda, el guion en el centro, lo observado a la derecha](img/film/film.png)

- **Escenas** (izquierda): haz clic en una para saltar a ella en el guion.
- **El guion** (centro): se muestra tal como está escrito. Elige cualquier **versión** arriba.
- **La historia** (derecha): *Usar la historia tal cual* deja de lado todas las sugerencias y no toca el guion. *Bloquear esta versión* fija la historia a partir de la cual se hará el resto de la película.
- **Lo que noté**: sugerencias sobre estructura, ritmo, narración visual y lo difícil que será hacer la película. Son solo consejos. *Me ocuparé* y *Descartar* solo llevan la cuenta; **nada edita nunca tu guion**.
- **Versiones**: un cambio en la historia siempre es una **versión nueva**; las versiones anteriores y una versión bloqueada nunca se cambian. Para avanzar después de un bloqueo, escribe una versión nueva y bloquéala.

Si tu historia todavía no es un guion (una idea, una sinopsis, un tratamiento o una escaleta), el panel de la historia muestra en qué punto del camino hacia uno está (logline, sinopsis, tratamiento, puntos de giro, escaleta, guion). Escribe o pega el siguiente paso como versión nueva; cuando el guion esté escrito, bloquéalo.

## Reparto y mundo: la biblia de producción

Abre **Reparto y mundo** en la parte superior. La primera vez, FilmCrafter la rellena a partir de tu historia (los personajes con diálogo y los lugares); **Añadir desde la historia** incorpora después lo nuevo y nunca cambia lo que escribiste.

![Personajes: imágenes, detalles, figura, vestuario y estados](img/film/cast.png)

- **Personajes, Lugares, Objetos**: cada uno es una entrada con **estados** (Sarah a los 8, a los 28, a los 70; la cocina de día y de noche). Trae tu propio arte (la primera imagen es la maestra); se copia en la película y el original no se toca. Los lugares tienen una distribución (puertas, ventanas, puntos de referencia, dónde pueden estar los actores y por dónde puede ir la cámara) para que un decorado no cambie entre planos.
- **Un decorado para un lugar (opcional)**: un decorado es una versión de un lugar por la que la cámara puede moverse, de modo que se ve igual desde cada plano. Abre un lugar (Reparto > Lugares) y, debajo de sus imágenes, elige cómo crearlo: **Desde las imágenes de este lugar** (una pulsación, sin 3D) o **A partir de un modelo 3D** (un archivo .glb/.gltf, un archivo .blend de Blender o **Construirlo en Blender**: se abre un archivo en blanco en Blender, construyes y guardas, y luego pulsas **Traerlo de vuelta desde Blender**). **Mirar desde la cámara** muestra lo que ofrece el decorado; **Planificar los planos** abre DirectorCam sobre él; **Editar el decorado** abre el constructor de decorados completo. Blender es opcional y FilmCrafter nunca lo instala ni lo modifica.

![Un lugar sin decorado todavía: dos formas de empezar](img/place-set.png)
![Un lugar con su decorado](img/place-set-made.png)

- **Reglas y estilo**: el estilo visual, las reglas del mundo y cómo se hace la película (fotografía, iluminación, movimiento, sonido).

![Reglas y estilo: el tipo de película, un estilo visual elegido por su imagen y un ambiente de género opcional](img/film/bible.png)

Reglas y estilo se guarda con su botón **Guardar**. Si antes miras otra pestaña o pantalla, tus cambios sin guardar siguen ahí al volver (hasta que cierres la aplicación); **Descartar cambios** vuelve a lo guardado.

### Imágenes, atuendos y objetos

- Las **Imágenes** deben ser archivos PNG, JPG o WebP reales, de hasta 25 MB. Un archivo vacío, dañado o renombrado se rechaza indicando su nombre, y los demás que elegiste se añaden igual. La primera imagen de una entrada es su maestra; usa la lista debajo de cada imagen para decir qué muestra, **reemplazar** para cambiarla y **quitar** para retirarla (el archivo se queda en la carpeta de la película).
- **Vestuario**: el atuendo marcado como *puesto* es el que se escribe en los prompts. **usar este** cambia cuál es; **quitar** retira un atuendo de la lista.

![Vestuario: el atuendo puesto es el que se escribe en los prompts](img/cast-wardrobe.png)

- **Objetos**: **Cómo se ve** se escribe en los prompts de los planos que nombran el objeto. Las **Notas** son para ti. Las imágenes de un objeto van a los planos que lo nombran, o a todos si ninguno lo hace.

![Un objeto: sus imágenes, cómo se ve, tus notas y sus estados](img/cast-props.png)

### Renombrar, retirar y recuperar

- **Renombrar** un personaje, lugar u objeto mantiene su vínculo con los planos ya escritos: siguen usando el nombre antiguo en su texto y siguen recibiendo las imágenes, la descripción y la figura de la entrada. **Añadir desde la historia** no vuelve a añadir el nombre antiguo.
- **Quitar** quita una entrada de la biblia, y sus imágenes dejan de enviarse con tus planos la próxima vez que abras Crear. **Devolverlo**, que aparece justo después, lo recupera tal como estaba. Las imágenes siempre se quedan en la carpeta de la película.

![Después de retirar algo, Devolverlo lo recupera](img/cast-putback.png)

### La figura de un personaje

En **Personajes**, abre **Forma del cuerpo y rostro** para hacer a alguien más alargado, más ancho, con la cabeza más grande o exagerar un rasgo. Pulsa un preajuste (se apilan, cada uno en sutil, fuerte o extremo), toma un tipo de personaje completo o mueve las medidas. La figura de al lado es un diagrama del objetivo, no una imagen de tu personaje.

![Forma del cuerpo y la cara: preajustes con intensidades y un diagrama del objetivo](img/cast-shape.png)

### Crear imágenes: personajes, lugares y objetos

Cada entrada de **Reparto y mundo** tiene **Crear una imagen…** junto a su encabezado **Imágenes**, así que no necesitas arte propio. Se dibuja con cualquier modelo de imagen a partir de lo que escribiste, el estilo visual de la película y, para un personaje, el atuendo puesto y la forma del cuerpo y la cara.

| Para | Puedes crear |
| --- | --- |
| Un personaje | Hoja de personaje, cuerpo entero, primer plano de la cara, vista lateral, vista trasera, una **expresión** con nombre, una hoja de expresiones, una **pose** con nombre, una hoja de poses, un **atuendo** con nombre |
| Un lugar | Vista amplia, ángulo inverso, desde la izquierda, desde la derecha, ángulo alto, un detalle cercano, **otra hora o estado** (de noche, destrozado), una hoja de ángulos, un plano de planta |
| Un objeto | Vista principal, vistas frontal, lateral y trasera, un detalle cercano, otro estado (roto, brillando), una hoja de giro |

1. Crea primero la imagen principal (hoja de personaje, vista amplia o vista principal) y pulsa **Usar esto**: las demás se hacen a partir de ella, así que muestran la misma persona, lugar u objeto.
2. Elige el tipo de imagen. Para expresiones, poses, atuendos, detalles y estados, di lo que quieres; separa varios con comas para obtener una imagen de cada uno. **Elegir varios tipos a la vez** reúne, por ejemplo, tres ángulos de un decorado en un solo precio (ocho imágenes como máximo de una vez).
3. Elige el proveedor y el modelo, lee el precio, pulsa **Generar** y confirma. No se envía nada antes, y primero se comprueba el presupuesto de la película.
4. **Usar esto** añade el resultado. Una vista principal pasa a ser la imagen maestra; las demás se añaden al lado. **Descartar** aparta un resultado. Haz clic en una imagen para verla en grande, o usa **Comparar lado a lado**.

**Qué planos reciben qué imagen:** las imágenes principales y otros ángulos van adonde vaya la persona, el lugar o el objeto. Una expresión, pose o atuendo con nombre, un detalle cercano u otra hora o estado solo van a los planos cuyo texto (o encabezado de escena) los nombra. Las hojas de ángulos, las hojas de giro y los planos de planta son para que tú los mires; un plano las recibe solo cuando no hay otra imagen.

**Todo lo que falta de una vez:** cuando varias personas, lugares u objetos no tienen imagen, **Crear imágenes que faltan…** encima de la lista muestra un solo precio para todas, pregunta una vez y te deja elegir cada resultado. Si una ya tiene una imagen creada y en espera, no se vuelve a cobrar.

![Crear una imagen de un personaje](img/cast-picture.png)


**En el vídeo:** a los fotogramas clave y al video que se creen después (desde la próxima vez que abras Crear) se les da la imagen hecha para la figura que está activa, y la figura en palabras. Si cambias la figura, la aplicación vuelve a tus propias imágenes hasta que hagas una nueva para ella. Los fotogramas clave y el video ya creados no cambian. Un video hecho a partir de un fotograma clave parte de esa imagen, así que rehaz primero el fotograma clave. Los modelos siguen la figura solo de forma aproximada: revisa la imagen antes de pagar el video.

### Paquete de referencia de un personaje

**Dónde:** *Reparto y mundo → Personajes →* elige un personaje *→ Imágenes → Paquete de referencia…* (aparece atenuado hasta que el personaje tiene una imagen; el motivo se muestra al pasar el cursor).

Un paquete de referencia es un conjunto cuidado de imágenes de un personaje, todas dibujadas a partir de una **maestra** que tú apruebas: giro (frente, lado, espalda…), expresiones, poses y detalles. Funciona igual para un personaje que importaste, uno creado en la aplicación y un diseño estilizado (de caricatura, pintado, 3D).

1. **Maestra.** Elige una de las imágenes del personaje, di qué muestra, confirma que muestra solo a este personaje y, si no lo muestra todo, describe qué dibujar para el resto.
2. **Paneles.** Marca los paneles que quieras. Cada uno es su propia imagen con su propio precio; ves el total y confirmas antes de que se envíe nada. Una imagen terminada es solo una **propuesta**: **Aprobar** o **Recházala**. Volver a crear un panel añade una versión nueva; la aprobada se mantiene hasta que apruebes la nueva, y cada versión se conserva a tamaño completo.
3. **Enviar a planos.** Un panel aprobado se puede enviar a planos. Pasa a ser una de las imágenes del personaje y la coincidencia habitual decide qué planos lo reciben (una cara enfadada no se envía a un plano tranquilo). **Sacar de los planos** lo retira; no se borra ningún archivo. No se cambia nada ya aprobado en un plano o una toma.
4. **Montar una hoja aquí** junta los paneles aprobados de una hoja en una sola imagen para mirarla, en tu equipo. No cuesta nada y nunca sobrescribe una hoja anterior.
5. **Qué afecta cambiar la maestra** enumera los paneles dibujados con una maestra anterior y los planos que mencionan al personaje. Cambiar la maestra nunca regenera, desaprueba ni reenvía nada por sí solo.

Una imagen dibujada no demuestra que la cara, el cuerpo o el atuendo coincidan con la maestra. Mira cada una antes de aprobarla.


### Animación preliminar desde Blender (paquetes de plano)

**Dónde:** *DirectorCam → Animación preliminar de Blender…*

Planifica la cámara y los tiempos de un plano en Blender, expórtalo como paquete `.shotbridge` y tráelo aquí como **referencia para mirar**. Elige el plano y luego **Elegir un paquete…**: la aplicación muestra lo que hay dentro (fotogramas, velocidad de fotogramas, cámara, etiquetas, avisos) antes de copiar nada. **Añadir como revisión nueva** lo conserva; cada importación es una revisión numerada y las anteriores se quedan. Una revisión te espera: **Aceptar** una (la revisión aceptada anterior se conserva como *reemplazada*) o **Recházala**.

- Es gratis. Importar nunca renderiza, gasta dinero ni cambia una toma. Las tomas ya hechas para el plano se enumeran para que juzgues si se hicieron con una animación preliminar más antigua.
- Se rechaza, indicando el motivo y sin dejar nada, un paquete dañado, con archivos que no declaró, sumas de verificación erróneas, un video que no coincide con lo que dice (tamaño, velocidad de fotogramas, duración) o un archivo `.blend`.
- La velocidad de fotogramas del paquete se muestra junto a la de la película. No se estira ni se cambia el tiempo de nada.
- Los datos de cámara son **solo orientativos**: ningún modelo de aquí acepta una trayectoria de cámara como dato, así que nunca se obliga a un proveedor a seguirla. Las etiquetas de objetos se conservan y se muestran; nada se coloca a partir de ellas.


### B-roll (insertos sobre la película)

**Dónde:** *Estudio → la barra Montaje sobre la línea de tiempo → Más → Material de apoyo…*

Coloca imágenes y videos sobre la película durante un rato: una calle tras la ventana, un inserto de una carta, un mapa. Todo es gratis y local.

1. **Añadir una imagen o un video…** lo pone en la biblioteca (se copia en la película; tu original no se toca). Una fuente usada por un inserto no se puede quitar hasta que se retiren esos insertos.
2. **Añadir pista de apoyo.** Una pista superior se dibuja sobre una inferior. Puedes ocultar o bloquear una pista; una pista oculta no se dibuja en ningún sitio.
3. **Colocar:** elige la pista y la fuente, el momento (empieza en el cabezal de reproducción) y la duración. Después cambia el inicio, la duración, el punto de inicio dentro de un video, la opacidad, el tamaño, la posición y el ajuste (llenar el fotograma o mostrar la imagen completa) con **Aplicar**.

Reglas, cada una explicada en el panel cuando te detiene: un inserto nunca alarga la película, no puede pasar de su final, no puede solaparse con otro en la misma pista y un inserto de video no puede durar más que el video. El B-roll no tiene sonido propio. La película terminada y el botón **Vista previa** muestran el B-roll; el reproductor principal, que reproduce el archivo de cada plano, no. **Deshacer** revierte cualquier cambio. Los insertos entran y salen por corte (aún sin fundidos). El carril propio de la película solo muestra los planos de la película.

Las versiones antiguas de la aplicación no conocen el B-roll: una película con B-roll abierta y guardada en ellas pierde sus insertos.


### Sugerencias de cobertura

**Dónde:** *Generar → la fila de pestañas → Cobertura…*

Para cada escena, la aplicación compara tus planos con las propias personas, palabras y objetos de la escena y sugiere lo que puede faltar, cada cosa con el motivo y la prueba: un plano general de apertura, un primer plano para alguien con dos o más frases que nunca lo tiene, una reacción para alguien que está pero nunca aparece solo, un plano de detalle de un objeto que nunca se muestra de cerca o algo a lo que cortar en un plano único de diez segundos. Son reglas simples, un punto de partida y no un veredicto.

- **Mirar no cambia nada.** Gratis y local.
- **Añadir este plano** añade un plano *planificado* (encuadre, personas, lugar y objetos rellenados, y una nota que dice de dónde salió). No se crea imagen ni video, no se gasta dinero y no cambia ningún plano, toma ni aprobación existente. No está en el montaje hasta que lo coloques.
- **No hace falta** oculta una sugerencia; *Sugerencias ocultas* la recupera.
- Si la escena cambió desde que se mostró la sugerencia, se rechaza y la lista se recarga. Una escena con el máximo de planos que admite una escena no puede aceptar otro (el botón lo dice).


### Crear varios planos en un lote

**Dónde:** *Generar → Lotes…*

1. **Firma un límite de gasto** (un total y el máximo por vez). Firmar no gasta nada. Los lotes gratuitos de ComfyUI no lo necesitan.
2. Elige imágenes o video, un modelo y los planos, y luego **Presupuestar este lote**. Un modelo sin precio publicado no se puede usar aquí.
3. **Aprobar y empezar** muestra el total estimado. Los planos se crean **de uno en uno** y solo mientras la ventana Lotes está abierta.

Un fallo, un resultado desconocido, un precio cambiado o el límite **detienen el lote** para que lo revises; nada se reintenta solo. **Pausar** no pone nada más en la cola. **Detener** cancela un plano que aún no se ha enviado; uno que ya está en el servicio no se puede retirar y puede cobrarse. Si el resultado de un plano es desconocido, resuélvelo en la lista de renders antes de reanudar. Una película copiada o restaurada no arrastra un lote. Las cifras son estimaciones; lo que cuenta es la factura del servicio.

### Dejar que un agente de IA mire y sugiera

Un agente de IA que habla MCP se puede conectar a **una película**. Puede leer los planos de la historia, la cobertura, el montaje y los límites de gasto, y puede **proponer**: un cambio en un plano, un plano de cobertura, un B-roll, un marcador. No puede cambiar la película, gastar dinero, firmar nada ni aprobar sus propias sugerencias.

**Dónde decides tú:** *Estudio → Estudio del agente → Propuestas del agente* (aparece cuando un agente ha sugerido algo). Cada una muestra qué cambiaría y por qué. **Aprobar** la aplica por los mismos pasos que si lo hicieras tú (un cambio de B-roll o de marcador se puede deshacer en la barra Montaje); **Rechazar** lo deja todo como estaba. Si aquello a partir de lo que se hizo una sugerencia ha cambiado desde entonces, se marca como desactualizada y no se aplica.

**Para conectar uno:** abre la película, ve a *Estudio → Estudio del agente* y abre **Conectar un programa de IA**. Te da los ajustes para pegar en Claude Desktop, o un comando para Claude Code; cualquier otro programa que hable MCP puede usar los mismos ajustes. El servidor se ejecuta solo en tu equipo, lo inicia ese programa y está fijado a esa única película. El comando que ejecuta es:

```
python -m filmcrafter_engine.agenttools serve "<film folder>" --actor agent:name
```

Da acceso solo a un agente en el que confíes para leer tu guion: todo lo que lee llega al modelo de ese agente.

### Los modelos nuevos aparecen solos

Las listas de modelos se vuelven a pedir cada pocas horas, y **actualizar** en un selector de modelos las pide al momento. Kie.ai y fal.ai publican sus listas abiertamente. Con tu clave guardada, se pregunta a Google (Veo, imágenes de Gemini y Nano Banana) y a OpenAI (GPT Image) qué modelos puedes usar, y los más nuevos se añaden a los integrados. Un modelo nuevo puede no tener un precio publicado o pedir algo que FilmCrafter aún no envía; en ese caso lo dice antes de que se cobre nada. BytePlus no publica ninguna lista, así que sus modelos llegan con las actualizaciones de la aplicación, igual que los tipos de modelo totalmente nuevos.

Se guarda en el personaje y se añade en palabras a los prompts de sus planos desde la próxima vez que abras Crear. Las imágenes ya creadas no cambian, elegir una figura no crea ni cobra nada y los modelos siguen las palabras sobre la figura solo de forma aproximada: revisa la primera imagen antes de crear video. Los preajustes son los mismos que usa Production One.

### Elegir el estilo visual

**Dónde encontrarlos:** abre **Reparto y mundo** y luego **Reglas y estilo**; **Estilo visual** es lo primero de la página. (El botón **Estilos** del Estudio, en la barra izquierda, abre la misma biblioteca para toda la película.) La lista completa, con lo que es cada estilo, está en *La biblioteca de estilos visuales* más abajo.

1. **Elige el tipo de película**: *Fotorrealista*, *Animación 3D*, *Animación 2D*, *Híbrido 2D/3D*, *Artesanías manuales* (stop motion, plastilina, fieltro, papel) o *Movimientos artísticos y experimentales*.
2. **Elige el estilo** dentro de él, unos 100 en total (Hiperrealismo, Realismo documental, Cine negro, 3D pictórico, 3D con aspecto de plastilina, Cuento en acuarela, Anime de acción shonen, Stop motion de fieltro y lana, Ukiyo-e, Art Deco y más). Pasa el cursor para ver qué es cada uno.
3. **Si quieres, añade un ambiente de género** sobre cualquier estilo: fantasía épica, fantasía oscura, solarpunk, terror gótico, realismo mágico, épica bíblica y otros. Se superpone al estilo, nunca lo sustituye.

El estilo se **escribe en cada prompt de imagen y video**, con su nombre primero (los modelos dan más peso a las primeras palabras), una descripción más completa, una frase de *fijación del estilo* que es lo último que se elimina si un prompt se alarga, y una lista de cómo nunca debe verse. En un estilo dibujado, 3D o artesanal, las palabras del resto del prompt que piden una fotografía se reformulan para que no devuelvan la imagen al fotorrealismo; los estilos fotorrealistas no se tocan.

### Un estilo para una escena o un plano

Un estilo recorre toda la película, pero un sueño, un recuerdo o un plano suelto y raro pueden ir en otro. Abre el plano en el Estudio y usa **Buscar este plano** en la pestaña **Plano** (su primera opción, *Igual que su escena (o la película)*, vuelve a quitar el estilo), o pulsa la etiqueta **Estilo** en la parte superior del plano para elegir de la lista completa. El estilo propio de un plano gana al de su escena, y el de una escena gana al de la película. Tus notas para la película («mantén la barba de Sege») se siguen aplicando; el ambiente de género y la redacción personalizada de la película, no.

El control de estilo está en la pestaña **Fotograma clave** del plano, donde se crea la imagen. Un plano (o escena) con un estilo propio se vuelve a dibujar **por completo** en ese estilo, también los personajes: conservan quiénes son (forma de la cara, pelo, complexión, tono de piel, diseño del atuendo), pero se dibujan como todo lo demás, en lugar de copiar cómo estaban dibujadas las imágenes de referencia. Marca **Mantener a los personajes como se ven en la película** si solo debe cambiar el mundo. Esto cambia solo aquello a partir de lo cual se hace la **próxima** imagen o toma. No se vuelve a renderizar nada ya creado, no se cobra nada y una toma nueva muestra antes su precio, como siempre. Si la toma de un plano se hizo con un estilo distinto al que tiene ahora, la pestaña Plano lo dice («El estilo visual del video cambió después de crear este plano») y te deja la decisión. Cambiar el estilo de la película conserva todos los estilos que diste a una escena o un plano.

### Principios de animación

Los doce principios de la animación (comprimir y estirar, anticipación, puesta en escena, pose a pose, continuación del movimiento, aceleración y desaceleración, arcos, acción secundaria, timing, exageración, dibujo sólido, atractivo) están en **Reglas y estilo**. En cada plano, los pocos que encajan con lo que ocurre se añaden a su prompt (un salto lleva anticipación y compresión y estiramiento; un abrigo al viento lleva continuación del movimiento), nunca los doce. Los estilos dibujados y 3D usan la mayoría, las artesanías menos, y las películas fotorrealistas conservan solo los que también son buena actuación y buen oficio de cámara. Activa o desactiva cualquiera, o pulsa *Usar la elección del estilo*. Un perfil de actuación discreto (Contenido, Natural) deja fuera la exageración a menos que la hayas elegido.

![Los doce principios, cada uno con su imagen; los que usa esta película están iluminados](img/film/principles.png)

### El enfoque de un cineasta, en cualquier estilo

La **Biblioteca de direcciones** (Estudio, *Direcciones*, o desde la película) tiene 48 cineastas de América del Norte, América Latina, Europa, Asia, África, Oriente Medio y Oceanía. Cada uno es un enfoque visual convertido en rasgos: cámara, luz, color, montaje, movimiento, diseño, un estilo visual sugerido y un perfil de actuación. No son copias de ninguna película, y a los modelos se envían los rasgos (nunca el nombre del cineasta). **Una dirección funciona con cualquier estilo**: aplica el enfoque de Ryan Coogler a una película en stop motion y el estilo sigue siendo stop motion, mientras cada plano recibe sus tomas largas en movimiento, luz natural cálida sobre la piel y grupos que se mueven juntos. La selección sigue tu historia (género, atmósfera, energía), no un tempo.

![La Biblioteca de dirección: cineastas por región, emparejados con tu historia](img/film/directionlib.png)

Retirar una entrada nunca la destruye: se conserva la biblia anterior a cada cambio (las 30 más recientes).

### La hoja de interpretación (Director de interpretación)
Abre **Actuación** desde la barra izquierda del Estudio (en *Más*). **Escenas** muestra un borrador de para qué sirve cada escena y qué quiere, oculta y muestra cada persona, y señala frases habladas que pueden querer decir más de lo que dicen. Un borrador es solo un borrador: está marcado como **Borrador** y nunca se envía a un modelo. Pulsa **Conservar esto** para adoptarlo, o escribe el tuyo y pulsa **Guardar**; marcado como **Tuyo**, se usa. **Volver al borrador** lo deshace. **Personas** recoge cómo es cada persona, junto a lo que ya dice el reparto. En un plano, **Sugerir momentos (gratis)** redacta los momentos sin cobrar, y los botones de dirección (más contenido, más vulnerable, mantener más la reacción, ...) se aplican solo a ese plano. Nada de esto cuesta nada.

En la pestaña **Personas**, *Qué tipo de personaje* indica al Director cuando alguien no es una persona (un animal, un robot, una criatura, una caricatura): su sentimiento se describe entonces con las orejas, la postura, las pausas o cambios simples de forma en lugar de una cara humana. En **Estilo y arcos**, *Arco emocional* también enumera los lugares que vale la pena revisar (un giro brusco, un estancamiento, un tramo largo a máxima intensidad); pulsa **Descartar** en los que no estés de acuerdo. Mirar nunca cambia nada.

### Editar el montaje
En el modo **Edición** de la línea de tiempo hay un carril **Montaje**: un bloque por cada clip de la película. Haz clic en un bloque para elegirlo (el cabezal de reproducción va a su inicio). **Arrastra un borde** para recortar (se ajusta a otros cortes, marcadores y el cabezal; **Esc** cancela), **arrastra el bloque** para moverlo a un hueco o mantén **Alt** en el asa final para rodar el corte entre dos clips. **S** corta en dos el clip bajo el cabezal, **Delete** quita el clip elegido y deja un hueco, **Shift+Delete** lo quita y cierra el hueco, **Q** y **W** recortan su inicio o su final hasta el cabezal, **B** pone un marcador y **Ctrl+Z** deshace el último cambio (del montaje, una corrección de color o un estilo guardado). En **Más**, activa **Ripple** para que lo que sigue se mueva con un recorte, bloquea la pista o cierra un hueco. Nada de esto cambia una toma ni el plan de planos: el montaje se guarda en la película y la exportación (y **Vista previa**) lo reproducen fotograma a fotograma. Si un plano no está en el montaje, el carril lo dice y ofrece colocarlo. Todo lo demás sigue al montaje: las tarjetas de plano, los carriles de voz y sonido, el reproductor y el número de planos. Las capas y los subtítulos se quedan donde los pusiste en el reloj de la película.

**Clips grandes y el reproductor.** Si desplazarte por un clip grande (de más de 720 líneas o de más de 60 MB) va lento, abre **Más** en el carril de montaje y pulsa **Crear copias de vista previa de clips grandes**. El reproductor usa entonces copias pequeñas; la película terminada y **Vista previa** siguen usando tus tomas a calidad completa. **Quitar copias de vista previa** borra las copias y nada más. **Si algo sale mal:** cada edición se guarda en cuanto se hace. Si alguna vez se daña el registro de ediciones de la película, FilmCrafter recupera su última copia buena y te avisa (el archivo dañado se conserva al lado); si no hay copia buena, se detiene y lo dice en lugar de empezar de cero, y puedes restaurar desde **Archivo, Restaurar desde copia de seguridad**.

### El Editor inteligente
![El Editor inteligente: sugerencias para el montaje, cada una con su motivo](img/smart-editor.png)

En el carril de montaje pulsa **Sugerir…** (o Ctrl+K, *Editor inteligente*). Lee el montaje, el diálogo y los momentos y direcciones que escribiste, y enumera unas pocas sugerencias. Cada una dice **Qué** cambiaría, **Por qué** puede ayudar y qué clips toca. Pulsa **Previsualizar antes y después** para ver el cambio antes de decidir; pulsa **Aceptar** para hacerlo (un **Ctrl+Z** lo revierte) o **Esta no** para descartarla. Mira **Dejado así a propósito**: una pausa que pediste (*Mantener más la reacción*, *Más dubitativo* o un momento que escribiste) nunca se recorta, y el editor lo dice. Elige un **Estilo de montaje** (*Drama de personajes contenido*, *Conversación íntima*, *Montaje rítmico*) o escribe lo que quieres («ajusta esta escena», «dale al público más tiempo con su reacción»). Si no puede hacer lo que pides, lo dice; solo sabe ajustar los clips hablados y dar más tiempo a quien escucha. Es una lectura del montaje, no un veredicto: rechaza todo lo que no te convenza. Gratis; no se envía nada a ningún sitio.

### Preajustes, una versión vertical y un plan de serie
![La hoja Preajustes: apila preajustes, previsualiza qué cambia, aplica y deshaz](img/presets-sheet.png)

**Preajustes** (barra lateral, o Ctrl+K) reúne combinaciones ya hechas de lo que FilmCrafter ya te deja configurar: el estilo visual, la actuación, el color, el estilo de montaje y cómo se entrega la película. Elige uno o varios con **Añadir a la pila** (un preajuste de producción como *Microdrama vertical* ya apila los demás que le convienen), elige **Ver qué cambia** y lee la tabla: **Nuevo** se configurará, **Ya es así** ya está así, **Tuyo, conservado** significa que ya habías elegido algo distinto y se quedará a menos que marques **Reemplazar lo mío**. **Aplicar** cambia solo ajustes; no se regenera ni se cobra nada; **Deshacer la última aplicación** revierte lo que cambió. **Guardar como preajuste propio** guarda las elecciones de tu película (o una pila) con tu nombre; **Guardar como archivo…** y **Añadir un archivo de preajuste…** comparten un preajuste como un archivo pequeño. La pestaña **Versión vertical** explica que tu película conserva su propia forma: crea la versión para teléfono en Exportar (**TikTok / Reels 9:16**) y elige aquí, para cada plano, qué parte de la imagen ancha conserva (el centro por defecto); los subtítulos de una versión vertical quedan lejos del margen inferior una vez aplicado un preajuste de entrega vertical. La pestaña **Plan de serie** hace un plan para una temporada de episodios cortos a partir de tu idea: rellena cada episodio con una *Sugerencia* (un gancho, una escalada, un punto de giro, un final) que reescribes o **Conservas**; es una forma inicial, no una historia, y **Revisar el plan** te dice qué es todavía solo una sugerencia. Nada de esto gasta créditos; crear los episodios es un paso aparte que muestra antes su precio.

La Guía (arriba en la película) también enumera las herramientas de acabado, cada una marcada como opcional y gratuita: **Empezar desde un preajuste**, **Ajustar el montaje**, **Color** y **Títulos y rótulos inferiores**. Pulsa *Llévame allí* y el Estudio se abre con esa hoja ya desplegada.

![Un plan de temporada, con un botón que crea una película para cada episodio](img/season-films.png)

**Una temporada como películas.** En la pestaña *Plan de la serie*, **Crear las N películas de episodios** crea una película por episodio, en la misma carpeta que esta, después de preguntar. Cada una empieza como una escaleta hecha a partir del plan (la idea, el tono, las reglas y el gancho, desarrollo, giro y final de ese episodio), con los preajustes de esta temporada esperando en sus Preajustes y la duración del episodio. Es gratis: solo se escriben texto y ajustes, no se genera ni se cobra nada, así que las imágenes y el video de cada episodio se crean, mostrando antes el precio, como en cualquier película. Los episodios que ya tienen película no se tocan, así que puedes volver a pulsarlo tras añadir episodios o borrar una película.

Cuando la película esté lista, **Pulir mi película** (junto a la línea verde de «lista») te lleva por las sugerencias de montaje, el color y los títulos, uno tras otro. Cierra una hoja para pasar a la siguiente, o pulsa **Parar aquí** en la barrita de abajo.

### Mezcla y efectos en una capa
![Mezcla y efectos de una capa](img/mix-effects.png)

Selecciona una capa y abre **Mezcla y efectos** en el panel Capas. **Mezclar con la imagen** hace que la capa se funda en lugar de tapar: *Multiplicar* oscurece (una sombra, una viñeta), *Trama* y *Añadir* aclaran (fugas de luz, brillo), *Superponer* y *Luz suave* añaden contraste y color. **Mostrar solo a través de una forma** muestra la capa a través de un óvalo, un cuadro redondeado o un rectángulo, con borde suave; marca *Ocultar el interior* para una viñeta. En una imagen, **Recortar un color** vuelve transparente una pantalla verde (o de cualquier color): elige el color, cuánto, lo suave que es el borde y cuánto de su color quitar de los bordes de lo que queda. **Resplandor** y **Desenfoque** también están aquí. El reproductor muestra cómo se mezcla una capa; el resplandor, el desenfoque, las formas y los colores recortados se dibujan al crear la película. Todo es gratis.

### Clips de video sobre la película
En el panel Capas, **+ Clip de video…** pone un archivo de video sobre la película en el cabezal de reproducción: una imagen dentro de imagen, una reacción, un inserto de b-roll o un sujeto rodado contra una pantalla verde. El archivo se copia en la película (el original nunca se toca) y se reproduce todo lo que dura, hasta 10 segundos al principio; arrastra su barra en la línea de tiempo para alargarlo o acortarlo.

![Una capa de clip de video: dónde empezar, bucle, ancho, opacidad y un color recortado](img/video-clip-layer.png)

- **Empezar el clip en** indica a cuántos segundos del clip comienza, para que puedas usar la parte central de un archivo más largo. **Repetir desde el principio al acabar** lo repite en bucle mientras la capa esté puesta; sin ello, el clip desaparece al terminar.
- **Ancho** y **Opacidad** lo dimensionan y atenúan. Muévelo arrastrándolo en el reproductor, o dale un movimiento (fundido, deslizamiento, zoom…) como a cualquier capa.
- **Recortar un color** (en *Mezcla y efectos*) elimina una pantalla verde o azul, incluso mal iluminada o con ruido, con borde suave y un control deslizante que quita el color de la pantalla de los bordes del sujeto. **Mezclar con la imagen** (multiplicar, trama, superponer…) también funciona.
- **Buscar el color de pantalla** (bajo *Recortar un color*) mira los bordes de la imagen, o el primer fotograma de un clip, y fija el color de la pantalla verde o azul que encuentre, esté o no bien iluminada. Si no ve ninguna pantalla, lo dice y no cambia nada.
- **Todavía no:** el sonido propio del clip no se usa (añade tu sonido como siempre); el resplandor, el desenfoque, las formas, la rotación y los fotogramas clave son solo para imágenes y texto (el panel no los ofrece para un clip); el reproductor muestra el clip tal cual, y el recorte y la fusión se dibujan al crear la película. Un proyecto admite hasta 8 clips, de hasta 1 GB cada uno.

### Gráficos animados
![Gráficos animados: ocho títulos listos, con su texto](img/motion-graphics.png)

**Motion graphics** (el menú *+ Capa* de la línea de tiempo, la pantalla Capas o Ctrl+K) pone un título ya preparado en la película. Elige uno de los ocho (rótulo inferior, portada de título, título de capítulo, lugar y hora, rótulo de llamada, cita, número grande, tarjeta final), escribe su texto y revisa la imagen: se dibuja como lo hará la película y se muestra como se ve una vez asentado (entra con movimiento cuando la película se reproduce). **Añadir en el cabezal** lo coloca desde el momento en que está el cabezal. Son unas cuantas capas normales en un grupo: cambia después el texto, los colores, los tiempos o el movimiento como en cualquier capa, o pulsa **Quitarlo de nuevo** para eliminar el conjunto. En el panel Capas, cualquier capa puede tener además un **resplandor** o un **desenfoque**. No cuesta nada; no se genera nada.

### Color Studio
![Color Studio](img/color-studio.png)

Abre **Color** desde la barra izquierda del Estudio (en *Más*). Elige a qué se aplica la corrección: toda la película, una escena o un plano (primero se aplica la corrección de la película, luego la de la escena y después la del plano). Mueve los controles deslizantes (doble clic en uno para volverlo a cero) y mira el fotograma de antes y después; pulsa **Guardar corrección** cuando te guste. Una corrección se añade al montar la película; tus tomas nunca se cambian, y **Deshacer último guardado** recupera la corrección anterior. **Importar un LUT** acepta un archivo `.cube`; cada LUT indica si es creativo o técnico y qué espacio de color espera. Las imágenes de FilmCrafter son Rec.709, así que no se aplica un LUT hecho para metraje log o HDR (te lo dice). Guarda una corrección que te guste en **Mis estilos** y aplícala a otro ámbito con una sola pulsación.

## Planos

Abre **Planos** en la parte superior y pulsa **Desglosar la historia**. FilmCrafter redacta los planos de cada escena, como una primera pasada de director: un plano general para abrir la escena, cobertura para cada intercambio de diálogo y un inserto para un detalle que importa. Es un punto de partida: cambia lo que quieras.

Quién aparece en cada plano sale del guion. Quien según el guion está ausente («su padre está fuera en un turno») queda fuera, y una frase como «aparece un resplandor detrás de ella» conserva a las dos personas. El borrador aún puede equivocarse: revisa **En el plano** en cada uno y añade o quita personas.

![Los planos de cada escena y el contrato de un plano](img/film/shots.png)

Cada plano es un **Contrato de plano** que no depende de ningún modelo de IA:

- **Historia**: para qué sirve el plano, qué ocurre, el diálogo, quién aparece (vinculado al Reparto), dónde y cuánto dura.
- **Actuación**: lo que debe sentir el público y luego los momentos: qué quiere, necesita, teme y oculta cada persona, y cómo se nota; pequeños movimientos vivos que nacen del sentimiento, nunca un movimiento aleatorio de relleno.
- **Cámara**: encuadre, ángulo, lente, movimiento, enfoque, dónde está la cámara y por qué. **Sugerir según la emoción** propone cámara y luz con un motivo, y no aplica nada hasta que pulses **Usar esto**.
- **Luz** y **Continuidad**: la luz y por qué, la disposición en escena, cómo empieza y termina el plano, qué debe mantenerse igual y el sonido.

![Cámara: las opciones vienen con un motivo](img/film/shots-camera.png)

![La pestaña Actuación: el sentimiento y los momentos de actuación, y los principios de animación que llevará este plano](img/film/shots-acting.png)

Mueve, duplica, divide, une y retira planos libremente (un plano retirado se aparta, no se borra). Volver a ejecutar el desglose solo redacta las escenas que no tienen planos; los planos que editaste nunca se cambian. En un plano cuyo storyboard está bloqueado no se pueden cambiar el encuadre, las personas ni el lugar hasta que lo desbloquees.

## El Estudio: un solo lugar para hacer la película

**La barra izquierda.** Primero muestra el camino: **Inicio, Proyecto, Biblioteca, Estudio, Estilos, Revisión, Exportar**. Siete herramientas que una primera película no necesita (**Supervisor, Actuación, Continuidad, Capas, Iluminación, Igualar color, Limpieza**) están detrás de un solo botón **Más**; púlsalo para mostrarlas (entonces dice **Menos**), y la barra recuerda cómo la dejaste. El **Modo director** (en el menú **Más** de la barra superior) siempre las muestra. Cada herramienta está también en la paleta de comandos (Ctrl+K). Cuando a la barra superior le falta espacio, **Preguntar al Director** pasa a su menú **Más**.

En la parte superior de una película hay cinco pasos: **Historia, Reparto y mundo, Planos, Estudio, Exportar**. El **Estudio** es donde se crean las imágenes y el video, y puedes verlo de dos maneras con el conmutador **Tarjetas | Línea de tiempo** arriba a la derecha (o pulsa **‹ Película** en la línea de tiempo para volver a la historia, el reparto y los planos):

- **Tarjetas**: un muro de tarjetas, una por plano, con la tira de película arriba.
- **Línea de tiempo**: el estudio de edición completo (escenas, cortes, carril de diálogo, forma de onda de la banda sonora, capas, Supervisor, Revisión, Iluminación, Igualar color, Limpieza).

![Las tarjetas: imágenes para elegir y bloquear, la tira de película arriba, los botones Crear en amarillo, Revisar manos y caras en la barra y una marca en una tarjeta cuya imagen tiene mal las manos o una cara](img/film/make.png)

**El reproductor (vista Línea de tiempo).** Debajo de la imagen: **Plano anterior** (pulsa otra vez para retroceder más; primero va al inicio del plano en el que estás), **Reproducir / Pausa**, **Plano siguiente**, el tiempo, **Vista previa** (una versión pequeña y rápida de los próximos segundos con capas y sonido), la **barra de desplazamiento** (arrástrala para avanzar y retroceder por toda la película, también mientras se reproduce) y la barra de **volumen** (el botón del altavoz silencia). La barra espaciadora reproduce y pausa; J y L retroceden y avanzan 5 segundos. Una película sin archivo de sonido se reproduce con su propio reloj, así que Reproducir funciona igual.

En las tarjetas, tres pestañas siguen el trabajo:

1. **Imágenes.** Crea algunas imágenes de cada plano, elige una y **bloquéala**; ahí empieza el video. O usa tu propia imagen. Una imagen no necesita nada antes. **Revisar manos y caras** mira una vez cada imagen elegida en busca de manos, cuerpos y caras mal hechos (unos dos centavos cada una, con el precio mostrado antes); los problemas aparecen en la tarjeta, y bloquear una imagen marcada o crear un video a partir de ella te pregunta primero.
2. **Vídeo.** Cada plano cobra vida a partir de su imagen bloqueada (o trae tu propio video). Compara las tomas y **aprueba** la que vas a usar. El video de un plano está disponible cuando se ha elegido su imagen.
3. **Bocetos (opcional).** Una primera pasada más barata: una imagen rápida de la composición de cada plano. Elige una y bloquéala, y la imagen se hará después a partir de ella. Sáltatelo si quieres.

### Supervisor de producción

![El Supervisor de producción: hallazgos plano por plano, con una imagen y una tira de los planos que te necesitan](img/film/supervisor.png)

Todos los hallazgos de calidad en un solo lugar, **plano por plano**, cada uno con su imagen. La tira superior muestra solo los planos que te necesitan, coloreados según la gravedad (rojo grave, dorado leve, azul notas). Las fichas cuentan Graves, Leves, Notas y Decididos y filtran la lista. Haz clic en una imagen para revisar el plano. *Arreglar* vuelve a renderizar con la corrección y *Regenerar* vuelve a renderizar como estaba previsto, mostrando ambos el precio antes; las correcciones por lotes (como una serie de cortes bruscos en una escena) muestran una pila de los planos que abarcan. Los cambios de director se enumeran debajo.

En la **Línea de tiempo**, el inspector mantiene a la vista las pestañas habituales (Plano, Fotograma clave, Video); **Componer** (prompt, referencias, fotogramas inicial y final) y **Archivos** (tus propios archivos) están detrás de **Avanzado**.

![El inspector de planos del Estudio: Plano, Fotograma clave y Video están a la vista; Componer y Medios esperan detrás de Avanzado](img/film/studio-shot.png)

![Con Avanzado abierto: aparecen Componer (prompt, referencias, fotogramas inicial y final) y Medios, y el botón ahora dice Menos](img/film/studio-advanced.png)

**Exportar** es el último paso: elige una banda sonora (música, una mezcla de diálogo, una pista de ADR hecha en otro sitio; se copia sin cambios) o conserva el silencio, y exporta la película (un formato para cada forma de fotograma: 16:9, 21:9, 2.39:1, 4:3, 1:1, 4:5, 3:4, 9:16, 9:21; empieza en la forma propia de tu película) o escribe una carpeta de entrega para un montador. La entrega pone **la voz de cada persona en su propia pista** y los efectos de sonido, ambientes y música aprobados en las suyas, en sus lugares reales (los mismos cortes J y L y huecos que la película), en los archivos XML de OpenTimelineIO y Final Cut; los sonidos se copian al lado, y cada pista se escribe además como un archivo estéreo terminado en `audio/stems` (tan largo como la película, así que se alinea desde cero; es la vía para llevarlo a After Effects). Cuando la carpeta está escrita, se **vuelve a leer como lo haría un montador**: todo lo que falte, se solape o esté desfasado se dice en una frase debajo del resultado. **Enviar a tu montador** (Premiere Pro o DaVinci Resolve) añade una tercera línea de tiempo, *planos con sonido por pista*, con una pista de audio por voz y por tipo de sonido. Abre el `.fcpxml` de la carpeta en DaVinci Resolve (Archivo, Importar, Línea de tiempo) o el archivo para montador en Premiere; el montaje de imagen está también en el EDL.

**Extras al exportar.** **Sin texto en la imagen** omite los títulos, el texto en pantalla y los subtítulos, para editar o traducir en otro sitio (el archivo de subtítulos se escribe igual). **+ Título de capítulo**, en Texto en pantalla, añade un fino título dorado.

![Exportar: una línea de estado y tres paneles numerados: banda sonora, exportar la película, entregar a un montador](img/film/export.png)

**Dinero.** Cada generación muestra antes el precio del proveedor y espera tu sí. No se crea nada hasta que pulsas **Generar**. El trabajo elegido y bloqueado nunca es reemplazado por una generación nueva. Las imágenes y el video pasan por el mismo motor de render que usa PULSEFRAME: se aplican tus claves de proveedor, presupuestos, colas y reintentos, y un render que estaba en marcha cuando cerraste la aplicación continúa donde lo dejó.

Por dentro, la película crea un proyecto de render (en la carpeta `render` de la película) a partir de los contratos de plano y la biblia, de modo que las imágenes y los clips se hacen con los personajes, lugares, estilo, cámara, luz y actuación que definiste.

### Disposición en escena: un plano cenital de cada plano

![La pestaña Disposición: dónde están y hacia dónde miran las personas, dónde está la cámara y qué ve, y la línea entre las dos primeras personas](img/film/shots-blocking.png)

Abre un plano en **Planos** y elige **Posiciones**. Es un plano de planta visto desde el techo: cada persona es un punto con una flecha hacia donde mira, la cámara es dorada con un cono de lo que capta su lente, y la línea discontinua es la línea de acción de la escena. Los pequeños círculos grises son las cámaras de los demás planos de la escena.

- **El mapa de la escena.** Desglosar un guion redacta una distribución para cada escena (quién está dónde, los objetos, las dos personas que forman la línea) y una cámara para cada plano, todas a un mismo lado de la línea. Corrígelo una vez y todos los planos lo siguen. **Mover personas cambia** indica si arrastrar mueve a alguien **en toda la escena** o **a partir de este plano** (caminó hasta allí). **Eje de acción entre** elige a las dos. En una película desglosada antes, pulsa **Crear un mapa de escena**; **Quitar el mapa** deja cada plano con la distribución que mostraba. Un storyboard bloqueado conserva el plano con el que se bloqueó.
- **Sugerir distribución** coloca a las personas y la cámara según quién aparece en el plano, su encuadre (un plano general desde la pared cercana, un plano por encima del hombro detrás de una persona mirando a la otra, un primer plano de quien habla) y el plano anterior. Es un primer borrador gratuito; arrastra lo que quieras para cambiarlo. **El mismo suelo que el plano anterior** mantiene a las personas donde estaban.
- **Arrastra** una persona, la cámara, un objeto o los pequeños tiradores redondos para girar a una persona u orientar la cámara. El control deslizante fija cuánto abarca la lente. Haz doble clic en el tirador de una persona para darle la vuelta.
- **La línea de 180 grados.** Mantén la cámara a un lado de la línea discontinua entre dos personas, o parecerán cambiar de lado en pantalla entre planos. Si la cámara pasa al otro lado de la línea entre las dos que hablan (o las dos de la escena) desde el último plano que las tenía, la línea se pone roja, aparece una nota y la Revisión de continuidad también lo enumera. Es un consejo: a veces cruzar la línea es lo correcto.
- **Qué hace por la película.** El plano se convierte en palabras tal como lo ve la cámara («John a la derecha de la pantalla, mirando a la izquierda. Cámara por encima del hombro de Sarah») y se añade a los prompts de ese plano, de modo que las imágenes y el video se hacen con las personas donde las pusiste. Si el storyboard está bloqueado, el plano también queda fijo. Cuando un plano tiene disposición, esta decide quién está a la izquierda de la pantalla; las reglas automáticas de continuidad solo mantienen el vestuario y la luz en ese plano.

## Revisión de continuidad

En **Planos**, pulsa **Revisión de continuidad**. FilmCrafter lee los planos en orden y dice dónde **puede** haber cambiado algo: el atuendo o estado de una persona, el lugar o la hora dentro de una escena, un objeto que aparece y luego desaparece, cómo empieza un plano comparado con cómo terminó el anterior, por encima de qué hombro mira la cámara y las personas sin imágenes (cuyo rostro podría variar).

![La Revisión de continuidad: hallazgos por orden de probabilidad, cada uno con un motivo y qué hacer, incluida la cámara que cruza la línea](img/film/continuity.png)

Cada hallazgo dice por qué. **Es a propósito** lo deja de lado; **Lo arreglaré** lleva la cuenta; **Usar eso** aplica una sugerencia sencilla (como la forma en que empieza un plano). Nunca bloquea nada ni cambia la película por sí solo.

## Ayuda para escribir en Reparto y mundo (opcional)

En un personaje, lugar u objeto pulsa **Ayúdame a escribir**; en **Reglas y estilo** pulsa **Ayúdame a escribir esto**. FilmCrafter muestra lo que enviará (tu historia y lo que ya dice la biblia) y el precio (gratis si usas un modelo local), y espera tu sí. La sugerencia aparece junto a lo que ya tienes: marca lo que quieras, cambia las palabras y pulsa **Usar**. Lo que ya escribiste se marca como **tuyo** y se conserva a menos que marques la sugerencia. Nunca cambia nada por sí solo, y puedes ignorarlo por completo.

![Una sugerencia para un personaje: cada parte se muestra junto a lo que tienes, y marcas lo que quieres usar](img/film/assist.png)

![Una sugerencia para un plano: el sentimiento y la actuación, la cámara y la luz, cada una con su motivo, y eliges qué partes usar](img/film/shot-suggestions.png)

En la escalera de la historia (cuando tu historia aún no es un guion), **Escríbelo por mí** redacta el siguiente paso: se abre para que lo leas y edites, y solo se guarda como versión nueva cuando pulsas Guardar. En **Planos**, las pestañas Actuación y Cámara tienen **Ayúdame a escribir este plano**: sugiere el sentimiento, los momentos de actuación, pequeños movimientos, cámara y luz, cada uno con un motivo; marca las partes que quieras.

## Cómo orientarte

Cada paso de la parte superior muestra cuánto lleva avanzado y se pone verde al terminar (la historia está bloqueada, hay personas y un estilo, cada plano tiene un panel de storyboard…). **Atrás** y **Siguiente** abajo te llevan por los pasos en orden, con una línea sobre qué hacer aquí.

## Seleccionar y revisar: elige, mira de cerca, crea

Antes de crear imágenes o video eliges en qué planos trabajar. **Seleccionar y revisar** muestra cada plano como una miniatura, agrupada por escena.

![Seleccionar y revisar: planos agrupados por escena, cada uno como miniatura con su tiempo y encuadre](img/film/selectreview.png)

- **Tamaño:** Pequeño, Mediano o Grande (arriba a la derecha; se recuerda). Las miniaturas mantienen la forma del fotograma de la película, así que una película 9:16 muestra miniaturas altas.
- **Mirar de cerca:** la lupa de una miniatura (o `Z` sobre ella) abre una vista grande. `←` y `→` recorren los planos, `Esc` cierra, y la vista tiene la acción del paso en el que estás.
- **Elegir rápido:** *Todos*, *Sin imagen (n)* (los planos que aún la necesitan), *Ninguno*; *Seleccionar escena* / *Quitar escena* en cada encabezado de escena. Los planos bloqueados nunca se cambian.
- **Plegar escenas:** haz clic en un encabezado de escena para plegarla o abrirla (el encabezado muestra cuántos planos de ella están seleccionados); *Abrir todas las escenas* y *Plegar todo* están en la barra de herramientas. Una película de más de 60 planos se abre solo con su primera escena abierta.
- Los pasos **Fotogramas clave** y **Vídeo** usan miniaturas más grandes y se pueden ampliar de la misma manera.

![La vista grande](img/film/selectpreview.png)

## Tus propias voces: voz en off para cada persona

Si grabaste las frases tú, adjúntalas y la imagen las dice.

**Lo más rápido:** en la tarjeta de cualquier plano (Crear película) o en la línea de tiempo, pulsa **Añadir voz…** (o el pequeño micrófono de un plano de la línea de tiempo), o **suelta un archivo de audio en la tarjeta o en el plano de la línea de tiempo**. Un micrófono verde significa que todas las voces de ese plano están grabadas.

**Suéltalo sobre la persona.** En una tarjeta, arrastra un archivo sobre el plano y las personas que aparecen se iluminan; suéltalo sobre un nombre (dice *suelta aquí*) y el archivo pasa a ser de esa persona, al momento, sin tabla. Una nota dice lo ocurrido y ofrece **Deshacer** durante siete segundos (una voz reemplazada se conserva en `voice/_removed`). Si lo sueltas en la tarjeta pero no sobre un nombre, el archivo se asigna por su nombre como antes y, si algo no está claro, se abre la tabla de coincidencias.

**Grábalo aquí.** Pulsa **Grabar** junto a un nombre en una tarjeta, **Regrabar** en uno ya hecho o **Grabar las voces que faltan** en la pantalla Voz en off. La frase se muestra en grande para leerla. La **barra espaciadora** inicia y detiene, la barra muestra tu nivel y a la toma se le recorta el silencio. Escucha y luego **Quedarme esta toma** (Enter) o **Repetir** (R). Conservarla la adjunta a esa persona y pasa a quien aún esté en silencio en el plano, y después al siguiente plano sin voz; **Saltar a la siguiente frase** avanza sin grabar. Esc cierra. La primera vez, Windows puede pedir permiso para usar el micrófono (*Configuración, Privacidad y seguridad, Micrófono, permitir que las aplicaciones de escritorio lo usen*). Cada grabación de la pantalla Voz en off muestra su **forma de onda** junto al reproductor.

**Todo de una vez:** el botón **Voz en off** de la barra superior del Estudio (junto a *Seleccionar y revisar*), el enlace **Voz en off…** bajo *Banda sonora* en la pantalla Exportar (ambos funcionan también en modo Simple) y, en el modo Estudio, **Voz en off** (todos los planos a la vez) y la pestaña **Voz** de cada plano en la pantalla Planos.

![Voz en off: cada plano con alguien hablando, la frase y tu grabación o un botón para adjuntar una](img/film/voiceover.png)

1. **Nombra cada archivo según la persona y el plano:** `CHLOE_S01-04.wav`, `S01-04_Chloe.mp3` o `Lila S01-06 take 3.wav`. Cuando solo habla una persona en el plano, basta `S01-04.wav`. Funcionan WAV, MP3, M4A, FLAC, AAC y OGG.
2. **Añadir grabaciones…** y elígelas todas a la vez. Una tabla muestra con qué coincide cada archivo: *Listo*, *¿Quién es?*, *¿Qué plano?*, *No está en este plano*, *No se puede usar este archivo*. No se adivina nada: cambia el plano o la persona en la tabla y pulsa **Adjuntar**.
3. Un plano más corto que su grabación se **alarga para que quepa** (nunca se acorta). Una grabación de más de 15 segundos se marca: un modelo de video solo puede seguir hasta cierto punto, así que divide ese plano.
4. Tu archivo original nunca se cambia. **Reemplazar…** y **Quitar** conservan la grabación antigua en la carpeta `voice/_removed` de la película.

![La pestaña Voz de un plano](img/film/shot-voice.png)

**Sonido y música (la mitad de audio de Reparto y mundo).** Abre **Reparto y mundo → Sonido y música**. *Voces* muestra la voz de cada personaje y te permite describir cómo debe sonar (la marca *Aprobado* protege una voz que te gusta: nada la reemplaza por sí solo), y **Sugerir voces para este personaje** propone una descripción y busca voces que coincidan en tu propia biblioteca de ElevenLabs (la opción gratuita **Buscar coincidencias con mis notas** no necesita IA). *Efectos de sonido* y *Música* son tus bibliotecas: importa archivos que ya tienes, escúchalos, ponles nombre y etiquetas, indica a qué lugares, objetos, personajes y escenas pertenecen, y apruébalos o recházalos; retirar uno solo aparta el archivo. *Sonido de escena* planifica el paisaje sonoro de cada escena: añade un sonido a una escena o un plano, fija dónde empieza, lo fuerte que suena y cómo se desvanece, o pulsa **Ideas rápidas (gratis)** (leídas del lugar y de las notas de sonido de los planos) o **Preguntar al director de sonido…** (tu IA de escritura, precio antes). Cada idea muestra primero lo que ya tiene tu biblioteca. Son planes: nada genera sonido ni cuesta nada, y una indicación te avisa cuando su sonido o su plano ha cambiado. **Crear con IA…** (en las bibliotecas de efectos y música) crea un sonido nuevo con ElevenLabs, o música con ElevenLabs Music o Suno mediante Kie.ai: muestra el precio (o dice que el proveedor no publica ninguno), te pide aceptarlo y reconocer que los derechos comerciales **no están establecidos** para el sonido creado con IA (se guarda como «uso comercial: desconocido» hasta que lo definas) y pregunta una vez más antes de enviar nada. Un sonido que ya creaste se reutiliza gratis. En el modo **Editar** del Estudio, el sonido planificado se muestra como carriles bajo las voces, y la película exportada lo mezcla: la música y el ambiente bajan bajo las voces, un limitador evita la saturación y **Sonido de escena → Cómo se mezcla** puede llevar toda la película a un volumen objetivo. **Escuchar esta escena** y **Escuchar toda la película** (Todo, Solo voces, Solo efectos, Solo ambiente, Solo música) reproducen la mezcla antes de exportar: las voces grabadas y el sonido aprobado de cada escena en orden, con la música bajando bajo las voces. Es gratis y local, no cambia nada, omite la imagen y el objetivo de volumen y previsualiza las películas de más de 20 minutos una escena cada vez.

**Dirigir una frase y una escena.** En el editor de una frase, **Hacer que suene más natural…** ofrece alternativas opcionales (tu IA de escritura, precio antes), **Guardar como versión hablada** mantiene tu redacción aparte del guion (que nunca cambia) y **Crear otra toma** dice las mismas palabras como una interpretación realmente distinta (con precio antes; se conservan tus otras tomas). En la pantalla Voz en off, **Dar voz a una escena…** muestra quién habla, quién tiene voz y el precio único, pide un tope de gasto y un solo sí, y dice solo las frases sin grabación; una frase que falla no deshace las demás, y si un cobro no está claro no se envía nada más. **Escuchar una escena** reproduce todo el diálogo de la escena en orden con las pausas que elijas, antes de crear video. **Puede estar desactualizado** enumera las tomas de video hechas para seguir una voz que se ha reemplazado, los sonidos cuyo archivo o plano cambió y una película exportada antes de que cambiara su sonido; nunca cambia nada.

**Crear una voz aquí (ElevenLabs).** Añade tu clave de ElevenLabs en **Ajustes** y la pantalla Voz en off gana **Voces para tus personajes**: para cada persona, **Dar una voz…** ofrece tres vías.

- **De tu biblioteca:** busca las voces que ya tienes en tu cuenta de ElevenLabs (propias, guardadas y predeterminadas), escucha la muestra y pulsa **Usar para** la persona.
- **Diseñar una:** describe la voz en una o dos frases (edad, sonido, acento, ánimo), pulsa **Escuchar algunas opciones…**, escucha, pon nombre a tu favorita y **Quedarme esta voz**. Se te pregunta antes de cada paso. Crear las muestras usa parte de tu plan de ElevenLabs, y ElevenLabs no publica cuánto, así que FilmCrafter lo dice y te pide aceptarlo en lugar de inventar un número. Conservar una voz ocupa un espacio de voz y no usa caracteres; la pantalla te dice cuántos espacios usas. No se conserva nada hasta que elijas.
- **Clonar la mía:** elige una o más grabaciones de una voz real (uno o dos minutos de habla limpia bastan), marca que es tu propia voz o que su dueño ha dado permiso, ponle nombre y **Crear la voz**. Necesita un plan de ElevenLabs con clonación instantánea; la pantalla te dice si el tuyo no la tiene.

Diseñar o clonar conserva la voz en tu biblioteca de ElevenLabs y ocupa uno de los espacios de voz de tu plan (primero lo confirmas; clonar también te pide confirmar, en un paso aparte, que la voz es tuya o que su dueño dio permiso). FilmCrafter no hará nada de esto sin ese sí, aunque otra cosa se lo pida. Una opción **Modelo** fija la calidad de la voz: **Eleven v4** (el predeterminado y el más expresivo: puedes poner indicaciones como `[laughs]`, `[whispers]` o `[sad]` en el texto), **v4 Turbo** (expresivo, la mitad de créditos), v3, Multilingual v2 (estable, sin etiquetas) o Flash v2.5 (rápido, la mitad de créditos, sin etiquetas).

**Voces en la pestaña Vídeo.** Selecciona un plano en el Estudio y abre la pestaña **Video**: arriba, **Voces en este plano** tiene una tarjeta para cada persona que habla, que muestra si su frase tiene voz, qué voz tiene y cuánto dura (la pestaña **Plano** muestra un resumen de una línea y un enlace aquí). Abre una tarjeta para tener allí mismo el editor de frases (abajo). Un plano donde habla una sola persona se abre directamente en ella. **Suelta un archivo de audio sobre un nombre** y pasa a ser la voz de esa persona en el plano.

**Los dos modos de la línea de tiempo.** La línea de tiempo del Estudio tiene un conmutador, **Tira de película | Edición**. **Tira de película** es el modo tranquilo por defecto: cada plano en un tamaño fijo (nada que arrastrar, estirar o aplastar), la banda sonora y el diálogo arriba, los cortes abajo. **Editar** es la línea de tiempo completa: arrastra su altura, añade capas y ve un **carril de voz** para cada persona que habla (un clip relleno es una grabación con su forma de onda real; un clip ámbar discontinuo es una frase sin voz, con sus palabras; un clip marcado como *hablado* lo creó ElevenLabs). Los carriles de voz están en una **banda de Voces** con un encabezado (cuántas frases tienen voz) y tres carriles a la vista, que se desplazan por sí solos; **Mostrar todo** la abre para todos. En Editar, haz clic en un nombre para elegir la voz de una persona, suelta un archivo sobre un clip o haz clic en un clip para abrir el editor de frases en una hoja. Cada película recuerda su modo y si la banda muestra a todos.

**El editor de frases (Dirigir una frase).** Está en las tarjetas de voz de la pestaña Video, y se abre como hoja desde un clip en modo Editar y desde **Dirigir…** junto a un nombre en una tarjeta de plano o en la pantalla Voz en off.

- **Ahora en la película:** escucha la voz actual (con su forma de onda), **Grabar** o **Regrabar**, **Añadir un archivo…** o **Quitar**.
- **Audio para un montador de sonido:** en **Sonido y música > Escenas**, abre **Audio para un editor de sonido**. Elige la frecuencia de muestreo, la profundidad de bits, el código de tiempo inicial, el volumen objetivo y el techo, y qué stems y mezclas quieres, pulsa **Qué se crearía** para ver el tamaño y luego **Exportar el audio**. Obtienes una carpeta con un stem por carril, mezclas FINAL y M&E en Broadcast WAV, una hoja de indicaciones y una línea de tiempo editable; cada archivo se vuelve a leer y comprobar. Prueba primero una exportación en tu propio editor: no se ha probado ninguna. Consulta `docs/PRO_AUDIO.md`.
- **Curvas de volumen y grupos:** en **Sonido y música > Escenas**, abre **Curvas de volumen y grupos**. Elige Voces, un carril de sonido o Toda la película, pulsa **Añadir un punto** y fija su tiempo, nivel y forma; crea **grupos** con un fader y un silenciador; añade **marcadores**; haz un **fundido cruzado** entre dos sonidos. Las curvas solo cambian el volumen y borrar una recupera los niveles anteriores. Consulta `docs/MIXER_AUTOMATION.md`.
- **Director musical:** en **Sonido y música > Escenas**, abre **Director musical**. Añade motivos y elige para cada escena música, música dentro del mundo o silencio a propósito (**Sugerir desde la escena** da un punto de partida gratuito y te dice por qué). **Texto para pedirla** da el texto que pegar en el generador de música; elige el resultado para ese lugar, anota quién lo aprobó y luego **Poner en la película**. Consulta `docs/MUSIC_DIRECTOR.md`.
- **Recortes (pantalla verde):** barra lateral > **Más** > **Recortes**. 1 Imágenes: trae una placa (sujeto sobre una pantalla verde o azul) y un fondo. 2 Recortar: **Comprueba la pantalla** primero, luego **Recortar**, mira el resultado, ajusta y **Exportar PNG** si quieres la imagen transparente. 3 Componer: pon el recorte sobre un fondo y **Guardar y renderizar**. No puede recortar un sujeto de una imagen sin pantalla. Consulta `docs/VIRTUAL_PRODUCTION.md`.
 **Clips:** trae un video de un sujeto sobre una pantalla (hasta 30 s), recórtalo y expórtalo con transparencia; en Componer, dale fotogramas clave a un recorte para que se mueva y renderiza un video. **Planos > Cámara > Cómo se hace este plano** puede pedir una placa de pantalla verde en lugar de una escena completa.
- **Decorados (WorldLock):** barra lateral > **Más** > **Decorados**. Crea un decorado, coloca imágenes en él en posiciones en metros (ancho, altura, profundidad), guarda cámaras y pulsa **Ver desde aquí** para ver el decorado desde una cámara. Añade una persona y una línea entre dos personas para comprobar que la cámara no la cruza. **Entre los planos** registra lo que se mueve de un plano a otro. **Bloquear este decorado** cuando esté aprobado. Un hueco en una vista significa que el decorado no cubre hacia donde mira la cámara: no se inventa nada. Consulta `docs/VIRTUAL_PRODUCTION.md`.
- **Habitación simple:** en **Decorados**, abre **Crear una habitación simple**. Indica su tamaño y colores, elige la pared de la puerta y de la ventana, añade muebles y pulsa **Crear la habitación**. Obtienes un decorado 3D con cámaras delante, a cada lado, enfrente y arriba, así un plano puede verse desde cualquiera. Las formas son sencillas a propósito: indican dónde están las cosas. Gratis. Puedes mover una pieza después en la pestaña **3D** del decorado.
- **Personas en un decorado:** en la pestaña **Disposición**, pulsa **Colocar una persona** y elige **Quién es**, dónde está, hacia dónde mira (0 es hacia el frente del decorado) y su estatura. La vista de una cámara la muestra como una figura lisa. Un plano en el que aparece, visto por una cámara del decorado, se pinta con la persona real en ese sitio y con ese tamaño; no sale en los planos en los que no está. Todavía no hay figuras sentadas ni tumbadas.
- **Cosas que se mueven:** en la pestaña **Entre los planos** de un decorado, anota qué cambia y en qué plano: un objeto 3D o una imagen puede moverse (ancho, fondo, altura, giro), cambiar de estado, irse o aparecer. Desde el plano siguiente, la vista del decorado, las palabras para el modelo de imagen y el informe de continuidad lo muestran así. Para poner una cesta sobre una mesa, usa **Sobre el suelo** al crear la habitación.
- **Vista del decorado (el decorado guía la imagen):** en la línea de tiempo, abre un plano y busca **Vista del decorado**. Elige una cámara de uno de tus decorados. La imagen inicial del plano se pinta a partir de lo que ve esa cámara, con la utilería tal como está en ese plano. Desmarca **Usar el decorado para la imagen de este plano** para no usarlo. Si el decorado cambia después, el panel lo avisa; nada se vuelve a crear solo. Guía la imagen, pero no la garantiza: revisa el resultado. Una imagen del lugar tomada desde un ángulo puede arrastrar el plano hacia él, así que indica qué cámara muestra en **La imagen del lugar muestra la vista desde** (la primera cámara si no la cambias). Los planos vistos desde un ángulo claramente distinto no toman de ella la distribución. Además se indica al modelo lo que la cámara no ve, para que no lo pinte. Si el decorado es de imágenes planas y la cámara las ve de lado, desde arriba, desde abajo o por detrás, el panel lo avisa antes de crear la imagen: gira la cámara, desactiva el decorado para ese plano o usa una habitación simple.
- **DirectorCam:** barra lateral > **Más** > **DirectorCam**. Elige un decorado, escribe el momento de la historia usando los nombres de las personas y cosas del decorado, pulsa **Planificar los planos** y **Conservar este plan**. Selecciona un plano para colocar su cámara por tamaño, escribir su posición, darle un movimiento y leer el consejo que hay debajo (marca *Saltarme la regla a propósito* cuando quieras romperla). **Vista previa** muestra el primer y el último fotograma; **Crear el paquete de plano** escribe los fotogramas y los mapas de profundidad y de objetos; **Dárselo a ese plano** fija la cámara del plano de la película. Consulta `docs/VIRTUAL_PRODUCTION.md`.
- **El menú izquierdo:** la misma barra está en todas las pantallas de una película (no en Inicio). Inicio, luego los pasos en orden (una marca cuando está hecho, un punto en el siguiente), luego Proyecto, Biblioteca, Estilos, Revisión, Agente de IA, **Más** para el resto y Ajustes. Una herramienta atenuada dice lo que necesita. Pulsar una herramienta en otra pantalla te lleva al Estudio en línea de tiempo con ella abierta.
- **Tiempos y ADR:** bajo una frase en Line Studio, **Abrir tiempos y ADR...** (la persona necesita una grabación en el plano). Desplaza la frase fotograma a fotograma y lee su código de tiempo, pide que se **alinee con el sonido de la imagen** (una sugerencia con una confianza indicada; tú la aplicas), **crea una toma ajustada** cuando sea un poco larga (se conserva el tono; el original se queda), márcala como **necesita ADR** y graba o añade una repetición de ADR como toma nueva junto a las demás. No se reemplaza nada; elige la toma que te guste. Consulta `docs/ADR_SYNC.md`.
- **Revisar el sonido:** en **Sonido y música > Escenas**, pulsa **Revisar el sonido** para medir tus grabaciones y sonidos de indicación (y una película terminada, si la eliges) en busca de saturación, silencios, ruido, cortes, chasquidos, volumen y más. Clasifica lo encontrado en por corregir, vale la pena escuchar y para información. Solo lee archivos y no da una puntuación de calidad: te muestra dónde escuchar. Consulta `docs/AUDIO_QA.md`.
- **Diseño de sonido:** en **Sonido y música > Escenas**, abre **Diseño de sonido** para una escena. Di cómo suena siempre el lugar y añade sus capas de ambiente (lluvia sobre el tejado cerca, un generador a lo lejos), y luego pide **Sugerir sonidos** por plano: solo se proponen los sonidos que nombra la acción escrita (una caída, un portazo, un removido, un paso). Elige un sonido para cada uno de tu biblioteca, apruébalo y luego **Poner en la película**. La distancia y el lado se convierten en un nivel y un balance estéreo; todavía no hay simulación de sala. Consulta `docs/SOUND_DESIGN.md`.
- **Dirigir la interpretación:** bajo una frase en Line Studio, **Planificar la interpretación...** te permite planificar cómo cambia el sentimiento dentro de la frase, dónde caen las respiraciones, risas y esfuerzos, las pausas, las palabras acentuadas y cómo afecta el cuerpo a la voz. Guárdalo y apruébalo, luego **Usar como versión hablada** y después **Decirlo** (precio antes). Los modelos que no se pueden dirigir palabra por palabra dicen lo que no pueden transmitir; Eleven v4 puede transmitir la mayor parte. Gratis hasta que lo hagas hablar. Consulta `docs/VOCAL_PERFORMANCE.md`.
- **Identidad de voz:** en **Sonido y música > Voces**, elige un personaje y abre **Identidad de voz**. Describe más su voz (idioma, tono, textura, hábitos vocales...), **bloquea** la voz aprobada para que FilmCrafter te avise si ella, su modelo o su referencia cambian, anota lo que pensaste tras escuchar, compara voces de tu biblioteca lado a lado (con estimación de costo, recordatorio de licencia y tus valoraciones anteriores) y guarda el personaje en tu **biblioteca de reparto** para usarlo en otra película. Nunca elige ni paga una voz. Consulta `docs/VOICE_IDENTITY.md`.
- **Interprétalo tú (experimental):** actúa la frase con tu propia voz y conviértela en la voz del personaje, en este equipo, gratis. Instálalo una vez (muestra antes el tamaño y la licencia), elige la voz a la que sonar (una toma con su voz, o una voz real con permiso de su dueño), graba o elige tu interpretación, compara ambas y **Usar esta toma**. Tu grabación nunca se cambia y el resultado se marca como sintético. Consulta `docs/SPEECH_TO_SPEECH.md`.
- **Hacer que se diga:** el texto es editable, y el precio se muestra bajo el botón antes de gastar nada. Con **Eleven v4** (o v4 Turbo o v3) elige un **sentimiento** (cálido, tierno, triste, enfadado, nervioso, emocionado, sarcástico, susurrando, gritando, cansado, divertido...), que inicia la frase y la recorre, y añade **reacciones** (risas, risitas, suspiros, jadeos, sollozos, carraspeo, pausas) donde esté el cursor. Entran en el texto como `[tags]`; puedes escribir cualquier sentimiento con palabras sencillas (`[tired but trying to smile]`). La puntuación también guía: *"..."* ralentiza una frase, *"—"* la corta, *"!"* añade fuerza. Los modelos más antiguos (Multilingual v2, Flash) leerían una etiqueta en voz alta, así que las fichas se ocultan para ellos.
- **Tomas:** se conserva cada versión hablada. Escucha cualquiera y pulsa **Usar esta toma** para cambiar a ella: cambiar es gratis y no envía nada. La toma reemplazada se conserva en `voice/_removed`.
- El texto que escribes aquí es solo lo que se dice. El diálogo escrito del plano, y por tanto ningún prompt de imagen o video, nunca cambia.

**Hacer que se diga una frase.** Una persona con voz tiene **Decirlo** junto a su frase (en la pantalla Voz en off y en la tarjeta del plano). La aplicación muestra primero lo que usará de tu plan, en caracteres y créditos (ElevenLabs cobra tu propio plan, así que no se muestra en dólares) y pide un sí; una frase ya dicha con esa voz es gratis y no pregunta nada. El resultado se adjunta como cualquier grabación y se marca como **dicho por ElevenLabs**, para distinguirlo de tu propia voz y reemplazarlo cuando quieras grabando o adjuntando la tuya (el dicho se conserva en `voice/_removed`). **Decir las frases sin grabación** hace todas las que faltan de una vez, precio antes. **Escucharla** reproduce una muestra corta de la voz de una persona (también pregunta antes: usa unos pocos caracteres, salvo que ya hayas escuchado esa frase). Tu clave de ElevenLabs se entrega solo a las herramientas de voz, nunca a nada más.

**Lo que ha usado la generación de voz.** Bajo las voces, una línea discreta muestra lo que ha usado esta película: los créditos que ElevenLabs *informó* y, aparte y marcado como *estimado*, el recuento propio de FilmCrafter donde ElevenLabs no informó nada. Abre **Detalles de uso y límite** para ver la lista reciente y fijar un límite (FilmCrafter se detiene antes de una frase que lo superaría). Si se envió una solicitud y la respuesta nunca llegó, FilmCrafter **no** la vuelve a enviar por su cuenta: dice que no está seguro de si se te cobró, y tú miras tu historial de uso de ElevenLabs y le indicas *cobrado* o *no cobrado*. La lista es `voice/ledger.json` de la película; restaurar una copia antigua nunca la revierte.

**Qué pasa al renderizar.** En un modelo que acepta audio de referencia (Seedance 2 en Kie.ai), tu grabación va con el plano y el prompt dice quién habla siguiéndola; tu fotograma clave aprobado va como imagen de referencia, para que la boca siga tu voz. **Lo que oyes en la película terminada es tu grabación**, colocada en la película en su plano, no el sonido propio del modelo de video. La carpeta de entrega al montador recibe cada grabación como un archivo propio, con el nombre del plano y la persona, en `audio/voice`. A los modelos que no admiten audio igual se les dice el texto, y tu grabación sigue siendo el sonido al exportar.

**¿Seguirá la boca a la voz? Qué se promete y qué no.** FilmCrafter lo pide de la forma correcta: envía tu grabación (alargada hasta la duración del plano, con silencio después de las palabras) como audio de referencia, envía las imágenes de los personajes, desactiva el sonido propio del modelo de video y escribe en el prompt «…speaks along to the reference audio… mouth shapes follow the voice exactly». **Que Seedance 2 mueva luego la boca a tiempo depende del modelo, y la documentación de Kie.ai sobre él solo indica los límites de tamaño y duración del audio y no promete sincronización labial a partir del audio de referencia.** Así que considéralo probable, no garantizado, hasta que lo hayas visto en tu propia película:

1. **Prueba primero un plano con diálogo** (la pantalla Crear película sugiere uno: prefiere un plano en el que alguien habla). Crea su fotograma clave, dale su voz, crea el video y mira la boca.
2. **Si la boca sigue, crea el resto.** Si se desvía, abre el plano en el Estudio y pulsa **Sincronizar labios de esta toma…**: un modelo de sincronización labial dedicado reajusta la boca de la toma terminada a tu grabación exacta. Es la vía fiable, y muestra antes su precio. Necesita una cara bien visible, así que va mejor en planos cortos y medios.

La sincronización labial en Kie.ai se cobra por segundo y el precio se muestra antes de confirmar, así que funciona en una película con límite de gasto.
3. Lo que oyes en la película terminada es siempre tu grabación (o la frase de ElevenLabs), nunca el sonido del modelo de video, sea cual sea el resultado de la boca.

**Dos personas en un plano:** adjunta la grabación de cada una; se colocan una tras otra en el audio del plano, y el prompt dice quién habla cuándo y que los demás escuchan. **Arrastrar y soltar:** suelta grabaciones en la pantalla. **Si una boca se desvía** en una toma terminada, abre el plano en el Estudio y pulsa *Sincronizar labios de esta toma…*: reajusta la boca a tu grabación.

## Qué modelo de imagen

En **Ajustes** añade una clave de Kie.ai, fal, Google, OpenAI o BytePlus; la aplicación enumera los modelos de cada uno y muestra el precio antes de crear nada. **Nano Banana 2.1** (el modelo de imagen de Google, octubre de 2026) es el modelo de imagen automático con una clave de Google (`gemini-nano-banana-2.1`: hasta 14 imágenes de referencia, 1K, 2K o 4K, y formas muy anchas o muy altas). En Kie.ai aparece como *Google - Nano Banana 2.1* (10 imágenes de referencia). El anterior Nano Banana 2 en Google (`gemini-3.1-flash-image`) está marcado como *en retirada*: Google lo apaga el 29 de octubre de 2026, así que elige 2.1 para cualquier cosa nueva.

![El selector de modelos: los modelos recomendados como tarjetas y todo lo demás en Todos los modelos con buscador](img/film/modelpicker.png)

**Seedream directo de ByteDance (BytePlus).** Añade una clave de **BytePlus (Seedream)** en Ajustes para usar Seedream mediante la API ModelArk de la propia ByteDance, solo para imágenes: **Seedream 5.0 Pro** (el modelo automático ahí), **5.0 Flash**, **5.0 Lite**, **4.5** y **4.0**. Sus precios se publican por imagen, así que la hoja de precios muestra una cifra exacta antes de crear nada: Seedream 5.0 Pro $0.045 hasta 1.5K y $0.09 a 2K (cada imagen de referencia después de la primera añade $0.003), Flash $0.018, Lite $0.035, 4.5 $0.04, 4.0 $0.03; una imagen que su moderación rechaza no se cobra. **4K llega con Seedream 4.5, 5.0 Lite y 4.0; Seedream 5.0 Pro se detiene en 2K** (igual en Kie.ai y fal). La calidad funciona así: Borrador y Estándar usan el tamaño básico (Pro: 1K y luego 1.5K, que cuesta lo mismo que 1K y se ve mejor), Alta y Máxima el mayor. Las referencias se envían dentro de la solicitud, así que antes no se sube nada a un enlace. Como todo proveedor, BytePlus pide el precio y tu confirmación antes de cada render, y su clave se guarda en el almacén de credenciales de tu equipo. FilmCrafter aún no ha creado una imagen real mediante BytePlus: la primera prueba tu clave y los ajustes.

**Seedream y el tamaño de imagen.** **Seedream 5.0 Pro** está en Kie.ai y en fal, y es una tarjeta recomendada en ambos. Llega hasta **2K** (2048 píxeles en el lado largo) en los dos proveedores: no tiene 4K. **Seedream 4.5** llega hasta **4K**. El selector marca ambos con *hasta 2K* o *hasta 4K*; son los tamaños máximos que los proveedores publican para cada modelo, y FilmCrafter no los ha probado con un render real. La **Calidad** del proyecto decide qué tamaño se pide: **Borrador** y **Estándar** usan el tamaño básico del modelo; **Alta** y **Máxima** piden el mayor que ofrezca el modelo, con la forma de tu película (por ejemplo, 2048 × 1152 para 16:9). Una imagen más grande cuesta más, así que un precio aprendido con el tamaño básico nunca se muestra para uno mayor: hasta que se haya creado una imagen de ese tamaño, la hoja de precios dice *Aún sin precio a este tamaño* y el presupuesto la cuenta con un precio deliberadamente alto. En Kie también puedes elegir tú el **Detalle** (básico o alto), junto al botón que crea la imagen; en fal el tamaño sigue la Calidad del proyecto.

## Tarjetas o línea de tiempo: la misma película de dos maneras

En la parte superior de una película, **Tarjetas | Línea de tiempo** cambia cómo ves los mismos planos:

- **Tarjetas** es el espacio de trabajo que parte de la historia: historia, reparto, planos, storyboard, fotogramas clave, video. Una **tira de película** recorre la parte superior de Crear película: arrastra el borde derecho de un bloque para acortar o alargar un plano, arrastra un bloque para moverlo. Las tarjetas, la lista de planos y el estudio lo siguen.
- **Línea de tiempo** es el estudio de edición completo (abajo). Elige el que convenga en cada momento; no se pierde nada al cambiar.

## Herramientas del estudio: el estudio de edición completo en tu película

El espacio de trabajo de la película es la puerta de entrada que parte de la historia. Para todo lo que el estudio de PULSEFRAME hace bien, pulsa **Herramientas del estudio** en la parte superior de la película. Abre el estudio completo sobre tu película:

![El estudio sobre una película: escenas arriba en la línea de tiempo, el diálogo como un carril de palabras, los planos como tarjetas y las capas en sus propios carriles](img/film/studio.png)

- **Línea de tiempo**: las escenas son las secciones, los cortes son la rejilla, el diálogo es el carril de palabras, la banda sonora es la forma de onda y los planos son tarjetas. Añade texto, imágenes, iconos y formas como **capas** en sus propios carriles y arrástralas arriba y abajo para ponerlas delante o detrás.
- **Inicio**, con las mismas herramientas que ya conoces. Las imágenes y tomas que eliges en el espacio de trabajo de la película aparecen aquí, y viceversa.
- **Inicio** te devuelve a la película.

Como el estudio empezó siendo una herramienta de videos musicales, en una película se ocultan algunas partes pensadas para la música, y alguna etiqueta puede seguir sonando así. Unas pocas herramientas aún hablan en términos de canciones; se están pasando a términos de cine una por una.

## La biblioteca de estilos visuales

![La biblioteca de estilos visuales: cada estilo con una imagen de ejemplo](img/looks.png)

Todos los estilos visuales que ofrece la aplicación, por tipo de película. Elige el tipo y luego el estilo en **Reparto y mundo > Reglas y estilo > Estilo visual**; los ambientes de género se añaden sobre cualquier estilo. Los mismos estilos están en el botón **Estilos** del Estudio (barra izquierda). Esta lista se escribe a partir de los propios datos de la aplicación.

### Fotorrealista

| Estilo | Qué es |
|---|---|
| **Imagen real cinematográfica** | Personajes y entornos digitales diseñados para parecer metraje de acción real. |
| **Hiperrealismo** | Parece filmado con actores reales y una cámara de cine. |
| **Realismo documental** | Detalle extremo de superficies: cada poro, hilo y reflejo, casi microscópico. |
| **Fotorrealismo estilizado** | Sin pulir, observacional, con luz natural; se siente vivido y auténtico. |
| **Fotografía editorial de moda** | Formas y materiales reales potenciados con color atrevido y luz expresiva. |
| **Fotografía artística** | Luz pulida y controlada, poses elegantes, composición de revista de lujo. |
| **Realismo de película analógica** | Atmósfera, simbolismo y composición artística en forma fotográfica. |
| **Cine negro** | Grano, halación y el color cálido e imperfecto de la película real. |
| **Realismo HDR** | Sombras profundas, luces dramáticas, calles mojadas por la lluvia y misterio. |
| **Realismo HDR** | Detalle rico conservado tanto en las sombras profundas como en las luces brillantes. |

### Animación 3D

| Estilo | Qué es |
|---|---|
| **3D estilizado** | Personajes pulidos y expresivos, iluminación rica y mundos detallados: el estilo de las grandes películas animadas. |
| **3D con cel shading** | Personajes 3D con formas deliberadamente simplificadas o exageradas, de lo tierno a lo dramático. |
| **3D low-poly** | Animación 3D renderizada para parecer dibujada a mano, con color plano y contornos de tinta. |
| **3D pictórico** | 3D facetado y geométrico con un aire limpio de juego moderno. |
| **3D estilo arcilla** | Modelos 3D renderizados con pinceladas visibles y la calidez del óleo. |
| **3D de diorama acogedor** | Plastilina de modelado digital con huellas dactilares y encanto artesanal de stop motion. |
| **3D semirrealista** | Mundos de cuento en miniatura con iluminación íntima y detalles diminutos. |
| **3D de caricatura** | Proporciones realistas con rasgos expresivos suavemente exagerados. |
| **3D inspirado en anime** | Cabezas enormes y exageración facial marcada para una personalidad cómica. |
| **3D de juguete de vinilo** | Modelos 3D con proporciones de anime, caras expresivas y sombreado gráfico. |
| **3D de papel** | Aspecto de figura coleccionable: superficies lisas y rasgos simples y simpáticos. |
| **Arte vóxel** | Objetos de papel plegado, bordes nítidos y mundos geométricos hechos a mano. |
| **3D de plastilina** | Mundos y personajes construidos con pequeños cubos de color. |
| **Animación fotorrealista de criaturas** | Personajes esculpidos y blandos con marcas de amasado y superficies maleables. |
| **3D estilo marioneta** | Criaturas animadas muy detalladas: pelaje, músculos y movimiento creíble. |
| **3D gótico estilizado** | Personajes digitales que se mueven con el encanto de las marionetas físicas. |
| **CGI con aire de stop motion** | Figuras angulosas, arquitectura de fantasía oscura e iluminación teatral. |
| **3D cinematográfico pictórico** | Animación digital con poses escalonadas y materiales artesanales simulados. |
| **3D expresivo de largometraje** | Formas 3D con volumen acabadas con pincelada visible pintada a mano y sombras marcadas. |
| **3D pop de acción gráfica** | 3D cálido y bien iluminado, con pelo cuidado, telas táctiles y caras que se leen con claridad. |
| **Escultura mate de color** | 3D estilizado con acentos gráficos planos, formas de pelo esculpidas y luz magenta y azul eléctrica. |
| **Escultura monocroma marfil** | Todo esculpido en colores de arcilla mate suave: marfil, azul pizarra, salvia y terracota. |
| **Cerámica esmaltada** | Un solo material marfil cálido en todo, modelado solo por la luz y la sombra. |
| **Miniatura de porcelana** | Arcilla cocida modelada a mano con esmaltes acumulados en cobalto, crema y celadón. |
| **Piedra tallada** | Fina porcelana blanca con una sobria decoración azul bajo esmalte. |
| **Madera tallada** | Caliza clara y mármol con marcas de herramienta, iluminados de lado. |
| **Bronce con pátina** | Talla de nogal y arce con veta continua y facetas de cincel visibles. |
| **Bronce con pátina** | Bronce fundido de metal oscuro, con cardenillo discreto y brillos desgastados. |

### Animación 2D

| Estilo | Qué es |
|---|---|
| **2D digital** | Personajes redibujados fotograma a fotograma, con líneas fluidas y cambios de forma expresivos. |
| **Inspirado en anime** | Personajes y fondos dibujados digitalmente: pueden imitar lo tradicional o verse nítidos y modernos. |
| **Dibujo animado occidental de TV** | Diseño de personajes distintivo, encuadre cinematográfico y poses clave expresivas, desde la quietud hasta la acción intensa. |
| **Dibujo de brazos de goma** | Formas atrevidas, expresiones claras y movimiento eficiente, a menudo exagerado. |
| **Animación limitada** | Movimiento vintage saltarín con extremidades flexibles, formas redondas y ritmo musical. |
| **Pictórico / acuarela** | Poses bien elegidas y movimiento selectivo: el cuerpo se mantiene mientras se mueven la cara, las manos o la cámara. |
| **Ilustración afrofuturista** | Pinturas en movimiento: pinceladas visibles, aguadas suaves y papel con textura. |
| **Rotoscopia** | Ilustración gráfica atrevida que mezcla patrones africanos, color y futurismo. |
| **Cuento en acuarela** | Animación calcada de movimiento filmado: movimiento realista con superficie ilustrada. |
| **Animación vectorial plana** | Aguadas suaves de pigmento, papel con textura y un aire ilustrado de ensueño. |
| **Dibujos del sábado por la mañana** | Siluetas nítidas, sombreado mínimo y color sencillo. |
| **Anime chibi** | Color atrevido, diseños sencillos y acción cómica enérgica. |
| **Anime shonen de acción** | Cuerpos diminutos, cabezas enormes y reacciones exageradas y juguetonas. |
| **Anime shojo** | Movimiento dinámico, batallas dramáticas y efectos de alta energía. |
| **Anime seinen** | Personajes de trazo delicado, imágenes románticas y efectos decorativos. |
| **Animación adulta occidental** | Diseños de personajes realistas y composición cinematográfica madura. |
| **Animación a tinta y aguada** | Gráficos simplificados y atrevidos para comedia, sátira y drama. |
| **Animación al carboncillo** | Líneas de tinta expresivas, sombreado fluido y aguadas pictóricas. |
| **Animación de boceto a lápiz** | Trazos difuminados, textura áspera y monocromo atmosférico. |
| **Ilustración en gouache** | Líneas de construcción visibles y energía de cuaderno de bocetos. |
| **Animación de cómic** | Superficies pintadas opacas y mates, con texturas artesanales sofisticadas. |
| **Animación xilográfica** | Contornos gráficos, encuadre de viñetas, tramas de puntos y acción dinámica. |
| **Animación de xilografía** | Marcas talladas fuertes, textura de arte popular y formas gráficas dramáticas. |

### Híbrido 2D/3D

| Estilo | Qué es |
|---|---|
| **Cuento cinematográfico 2.5D** | Arte plano dispuesto en capas en un espacio 3D: profundidad con aspecto ilustrado. |
| **Cuento: histórico** | Fotogramas de libro ilustrado con profundidad en capas: figuras altas y estilizadas, formas pintadas mates, sombras gráficas y haces de luz cálida. |
| **Cuento: ilustración épica** | El estilo de libro ilustrado para el mundo antiguo e histórico: ciudades de adobe, ríos, templos. Una interpretación visual, no una reconstrucción. |
| **Cuento: urbano actual** | El estilo de libro ilustrado a escala épica: figuras con túnicas, desierto y cielo inmensos, luz dramática. Una interpretación visual, no una reconstrucción. |
| **Cuento: relato popular** | El estilo de libro ilustrado en una ciudad actual: ropa y calles contemporáneas, las mismas figuras y formas pintadas mates. |
| **Cuento: fantasía** | El estilo de libro ilustrado para cuentos de aldea y populares: recintos, campo abierto, telas tejidas y estampadas, contado como una historia ilustrada. |
| **Cuento: documental educativo** | El estilo de libro ilustrado para tierras inventadas: torres, luces flotantes, criaturas simplificadas, color de crepúsculo. |
| **Cómics en movimiento** | El estilo de libro ilustrado para explicaciones: puesta en escena clara, luz serena, espacio para rótulos, mapas y gráficos. |
| **Técnica mixta** | Viñetas que cobran vida con movimientos de cámara, profundidad en capas y movimiento limitado de los personajes. |
| **3D híbrido de cómic** | Combina métodos, como personajes 3D sobre fondos 2D pintados, o collage. |
| **Híbrido anime 2D/3D** | Personajes 3D con contornos de cómic, texturas de tramas y efectos ilustrados. |
| **Pintura viva** | Modelos 3D con sombreado de anime, detalles dibujados a mano y efectos dinámicos. |
| **Collage mixto** | Animación 3D con pinceladas en movimiento y superficie de obra de arte. |
| **Animación de teatro de papel** | Fotografías, ilustración, tipografía y texturas de papel en capas. |
| **Animación de recortes fotográficos** | Escenografía ilustrada dispuesta como decorados teatrales con profundidad. |
| **CGI con texturas animadas** | Fotografías reales animadas como piezas articuladas. |
| **Animación de fotogramas mixtos** | Superficies 3D donde las marcas dibujadas a mano y las texturas de pintura siguen moviéndose. |
| **Novela gráfica cinematográfica** | Distintos sujetos animados a distintas velocidades de fotogramas para crear ritmo. |
| **Personajes dibujados en un mundo real** | Secuencias cinematográficas ilustradas con sombras dramáticas. |
| **Personajes dibujados en un mundo real** | Personajes limpios dibujados a mano colocados en lugares reales, con luz y sombra igualadas. |

### Artesanías manuales

| Estilo | Qué es |
|---|---|
| **Stop motion** | Personajes planos construidos con piezas móviles, de papel o digitales. |
| **Animación de plastilina** | Objetos físicos fotografiados fotograma a fotograma, con una calidad táctil y artesanal. |
| **Animación de marionetas** | Personajes de arcilla esculpida con formas suaves y textura visible del material. |
| **Stop motion de recortes de papel** | Marionetas físicas articuladas con vestuario, caras y decorados fabricados. |
| **Stop motion con ladrillos de juguete** | Formas de papel físicas animadas sobre una superficie plana o un decorado en miniatura en capas. |
| **Diorama / miniatura** | Figuras y decorados de bloques de construcción: lúdicos, modulares y visiblemente físicos. |
| **Pintura sobre vidrio** | Personajes y entornos con aspecto de miniatura y sensación de mundo pequeño. |
| **Animación con arena** | Pintura modificada directamente entre fotogramas, que crea transformaciones fluidas y oníricas. |
| **Animación de siluetas** | Arena remodelada fotograma a fotograma: siluetas fluidas y un aspecto efímero y texturado. |
| **Stop motion de fieltro y lana** | Figuras oscuras sobre fondos contrastados, que resaltan la forma, el gesto y la atmósfera. |
| **Pixilación** | Personajes textiles suaves, fibras visibles y acogedores mundos en miniatura. |
| **Animación de objetos** | Personas reales fotografiadas fotograma a fotograma para un movimiento extraño y entrecortado. |
| **Animación de objetos** | Objetos cotidianos que cobran vida con pequeños cambios de posición. |

### Movimientos artísticos y experimentales

| Estilo | Qué es |
|---|---|
| **Motion graphics** | Píxeles de videojuego retro con paletas limitadas. |
| **Animación de pizarra** | Tipografía, iconos, formas y diseños gráficos animados al ritmo de la música. |
| **Animación surrealista** | Los dibujos aparecen mientras se hacen; común en videos educativos. |
| **Animación expresionista abstracta** | Lógica de sueño, transformaciones imposibles e imágenes simbólicas. |
| **Animación minimalista** | Pintura, forma y color expresivos en movimiento. |
| **Arte glitch** | Formas simples, paletas restringidas y movimiento deliberado. |
| **Vaporwave** | Distorsión digital, píxeles corrompidos e interferencias de señal. |
| **Ciberpunk neón** | Neón en tonos pastel, ordenadores retro y escultura clásica. |
| **Retrofuturismo** | Color saturado y luminoso, ciudades lluviosas y futuros de alto contraste. |
| **Ciencia ficción holográfica** | Visiones del futuro de mediados de siglo. |
| **Art Nouveau** | Interfaces de luz translúcida e imágenes volumétricas. |
| **Art Déco** | Líneas botánicas fluidas y ornamento elegante. |
| **Xilografía ukiyo-e** | Simetría, lujo, acentos metálicos y geometría grandiosa. |
| **Pintura renacentista** | Estética de grabado japonés en madera: color plano y contornos marcados. |
| **Pintura barroca** | Realismo clásico, perspectiva y luz escultórica. |
| **Romanticismo** | Claroscuro dramático y movimiento cargado de emoción. |
| **Impresionismo** | Paisajes sublimes e intensidad emocional. |
| **Expresionismo** | Pincelada visible, luz cambiante y color atmosférico. |
| **Cubismo** | Formas distorsionadas y color que transmiten emoción en bruto. |
| **Pop art** | Formas fragmentadas y varios puntos de vista simultáneos. |
| **Bauhaus** | Color comercial atrevido e imaginería de los medios masivos. |
| **Inspirado en el arte popular africano** | Geometría funcional, colores primarios y composición estructurada. |
| **Animación de mosaico** | Imágenes que beben de tradiciones artísticas africanas concretas. |
| **Animación de vitral** | Imágenes compuestas con teselas de color, piedra o vidrio. |
| **Manuscrito iluminado** | Imágenes luminosas en tonos joya dentro de líneas divisorias oscuras. |
| **Ilustración en linóleo** | Letras ornamentadas, orlas decorativas y pinturas en miniatura. |
| **Animación con pastel de tiza** | Marcas talladas fuertes y textura impresa expresiva. |
| **Animación con pastel de tiza** | Color suave y polvoriento y transiciones difuminadas a mano. |

### Ambientes de género (superpuestos a un estilo)

| Estilo | Qué es |
|---|---|
| **Fantasía oscura** | Paisajes monumentales, luz mágica y escala mítica. |
| **Fantasía caprichosa** | Arquitectura gótica, criaturas extrañas y una atmósfera inquietante. |
| **Realismo de ciencia ficción** | Exageración encantadora y detalles mágicos juguetones. |
| **Space opera** | Tecnología verosímil y mundos futuristas realistas. |
| **Steampunk** | Naves monumentales, paisajes cósmicos y espectáculo heroico. |
| **Dieselpunk** | Ingeniería victoriana, maquinaria de latón, engranajes y vapor. |
| **Solarpunk** | Industria pesada, diseño militar retro y futurismo de entreguerras. |
| **Postapocalíptico** | Ciudades verdes, tecnología limpia y futuros optimistas. |
| **Terror gótico** | Infraestructuras abandonadas y naturaleza que recupera su lugar. |
| **Realismo mágico** | Sombras profundas, arquitectura siniestra y una belleza perturbadora. |
| **Épica bíblica** | Lugares cotidianos creíbles con cosas imposibles y discretas. |
| **Épica bíblica** | Escenarios antiguos, paisajes vastos y una escala reverente. |

## Lo que ha costado la película: Costos

El botón **Costos** en la parte superior de una película abre un resumen sencillo del trabajo de pago hecho para ella: imágenes, video, sincronización labial, voces, efectos de sonido y música, por paso y por proveedor. Una cifra se llama **informada** solo cuando la incluyó la propia respuesta del proveedor; todo lo demás se muestra como **estimación** y nunca se suma a una cifra informada. Los créditos de Kie, los créditos de ElevenLabs y los dólares de fal nunca se suman entre sí, porque son cosas distintas. El trabajo cuyo resultado se desconoce (puede haberse cobrado) se enumera aparte y no se cuenta hasta que indiques qué pasó en la lista de uso de voz. También se muestran los límites de gasto que fijaste. El costo del ayudante de escritura no se registra aquí. Costos solo lee: no puede iniciar ni pagar nada.

**Cómo se protege el trabajo de pago.** Un render solo se puede poner en cola con una confirmación de un solo uso que la carcasa de la aplicación entrega cuando pulsas un botón de confirmación; está ligada a ese lote exacto (la película, el proveedor, el tipo y los planos), caduca a los dos minutos y no se puede reutilizar para un lote distinto o mayor. El motor además rechaza cualquier lote único de más de 120 planos o de unos $250, diga lo que diga tu presupuesto: los trabajos mayores van en varios lotes, cada uno confirmado por separado.

## Trae tus propios materiales: storyboards, hojas, listas de planos y notas

Además de un guion, puedes traer lo que ya tengas. Pulsa **Materiales** en la parte superior de la película (junto a Guía y Costos) o ábrelo desde la Guía (**Tus propios materiales**). Elige archivos o una carpeta; FilmCrafter los lee y muestra un **plan** de adónde iría cada cosa. No se añade nada hasta que marques lo que quieres y pulses **Traer N a la película**.

| Traes | Va a |
|---|---|
| **Imágenes de storyboard** (PNG, JPG, WebP; una carpeta; un zip; o un PDF con una imagen por página) | La imagen de storyboard elegida de un plano. Nombra un archivo con su plano (`S01-03.png`, `scene 2 shot 3.jpg`) o déjalos en orden: los archivos sin plano en el nombre se emparejan por orden solo cuando el número de imágenes coincide con el de planos restantes; si no, eliges el plano de cada uno. |
| **Hojas de personajes, lugares y objetos** (carpetas como `characters/Sarah/front.png`, `locations/Kitchen.jpg`, `props/Red kettle.png`) | El miembro del reparto, lugar u objeto con ese nombre (una entrada nueva solo cuando el nombre es nuevo y lo dejas marcado). Se reconocen vistas como frente, lado, espalda, giro, expresión, pose y vestuario. La misma imagen nunca se añade dos veces. |
| **Notas** (CSV o TSV de Excel o Google Sheets; columnas como escena, plano, tamaño, movimiento, duración, descripción, diálogo, notas) | El encuadre, movimiento, duración, descripción, diálogo y notas de los planos. Palabras como CU, WS, OTS, push, handheld se convierten en las palabras de cámara de FilmCrafter; lo que no reconoce se conserva como nota, no se pierde. Una fila sin plano correspondiente puede añadir uno nuevo si la marcas. |
| **Notas** (.txt o .md) | Se conservan con la película. Una nota llamada como tono, mundo, reglas o evitar también puede añadirse a la biblia (se agrega al final; no se reemplaza nada). |

Una imagen que FilmCrafter no puede colocar se muestra en **Necesita tu respuesta**: di qué es (un panel de storyboard, un personaje, un lugar, un objeto, o déjala fuera) y, si es una persona, lugar u objeto, de quién es. **Dejar que cada panel de storyboard guíe el encuadre de la imagen principal de su plano** (marcado por defecto) convierte el panel en la referencia de encuadre del fotograma clave; es gratis, y la imagen en sí todavía se crea, y se cobra, más tarde.

**Cómo se usan las hojas.** Las imágenes de una persona se usan de dos maneras. Las imágenes que dicen *quién es* (el giro y las vistas de frente, tres cuartos, lado y espalda, como máximo cuatro) van a todos los planos en que aparece. Sus **imágenes de expresión, pose y atuendo** van solo a los planos en los que encajan, leídos a partir de las palabras del nombre de la imagen y del texto del plano: una imagen llamada *worried* (o *anxious*, *scared*) va a un plano donde está preocupada, *sitting* a un plano donde se sienta, *red coat* a un plano que nombra el abrigo rojo. Como mucho se envían una expresión, una pose y un atuendo por plano, y una imagen se envía solo cuando algo coincide de verdad. Nombra tus archivos con palabras sencillas (`sarah_worried.png`, `sarah_sitting.png`, `sarah_red_coat.png`) y funciona mejor. Una imagen cuyas palabras no coinciden con nada aún se usa como cara si hay espacio. Esto ocurre cuando las imágenes de la película se preparan para crear; la lista **Qué se enviaría** de un plano muestra exactamente qué referencias van con él. Los paneles de storyboard y las hojas son cosas distintas: un panel da el encuadre de un plano; las hojas, quién y cómo se ven las cosas.

**Lo que nunca hace.** Nunca gasta ni envía nada. Toma una instantánea de los registros de la película antes de añadir nada. Un storyboard bloqueado nunca se toca; un panel ya elegido para un plano, o el texto que escribiste en un plano, se reemplazan solo si marcas ese elemento. Tus originales se quedan donde están (todo se copia). Lo que se trajo queda registrado en `materials/imports.json` de la película.

**Límites.** Una página PDF debe contener una imagen (de una página dibujada como líneas o texto se indica que la exportes como imagen); una página con varios paneles cuenta como uno; los archivos de Excel deben guardarse como CSV.

## Exportar y la revisión de la película terminada

![Después de exportar: tu película está lista, con la versión vertical a un clic](img/export-ready.png)

Cuando termina una exportación completa, la hoja dice **Tu película está lista**, con su duración y tamaño, y **Mostrar la película en su carpeta**. Si la película aún no es vertical, **Crear también una versión vertical para teléfonos** genera un segundo archivo aparte para TikTok, Reels y Shorts: encuadrado para teléfono, con los subtítulos lejos del borde inferior, usando la parte de cada plano que elegiste en *Preajustes > Versión vertical*. La película que acabas de crear no cambia, y no cuesta nada: se hace en este equipo. Una exportación de borrador (algunos planos aún como tarjetas de storyboard) no se llama lista.

**Exportar** muestra la carpeta, el nombre del archivo y la duración antes de que pulses el botón. Tras exportar, FilmCrafter vuelve a leer el archivo terminado una vez, lo compara con lo pedido y lo dice en una línea: la imagen y el sonido duran lo que deben (con el número de fotogramas) y no hay nada en negro ni congelado, o una lista. Un **fallo** significa que la película está mal (no se puede leer, la imagen no dura lo debido, el sonido termina antes o después de la imagen). **Vale la pena mirar** significa un tramo en negro de un segundo o más, un tramo inmóvil de 2.5 segundos o más (en un borrador con claquetas es lo esperado y solo se anota), sin pista de sonido o con sonido en silencio de principio a fin. Si la revisión no puede ejecutarse, la película se conserva y lo dice. La revisión es gratis y solo lee el archivo.

## Escenas de acción: peleas, persecuciones y momentos deportivos

En la pantalla **Planos**, **Escena de acción...** planifica una pelea, una persecución o un momento deportivo como una serie de planos cortos. Los modelos de video dibujan bien una cosa clara y mal las secuencias físicas largas, así que el plan corta la acción como lo hace un montador de acción: primero el lugar, luego un golpe y su impacto en planos *Momento deportivo* (el corte vende el contacto), cortes a una mano, un pie o una cara, y la ventaja pasando de un lado a otro hasta el final que elegiste. Es gratis y local: no se envía ni se compra nada.

1. Elige el **tipo**: *Pelea a puñetazos, Duelo armado, Persecución a pie, Persecución en vehículo* o *Momento deportivo*.
2. Elige la **escena**, el **primer bando** y el **otro bando** (nombres de la escena; en una persecución el primero es quien huye; en un momento deportivo, el jugador), **cómo termina** (gana el primer bando, gana el otro, no gana ninguno, se interrumpe), **cómo se siente** (realista: esfuerzo y errores; intensificado: amplio y estilizado) y **cuántos planos** (de 4 a 14). Un duelo armado pide el arma; una persecución en vehículo, el vehículo.
3. Pulsa **Planificarlo**. Obtienes los momentos: el lugar, cada acción, su reacción, los detalles y el final. Cada uno muestra su cámara (tamaño, movimiento), su duración, una nota de sonido y quién tiene la ventaja. **Edita cualquier línea**; tus cambios se conservan. **Probar otro** da un plan distinto con las mismas opciones (las mismas opciones siempre dan el mismo plan).
4. Pulsa **Añadir estos N planos a la película**, después del plano que elijas (por defecto, el último de la escena). Se añaden como **planos nuevos**: no se cambia ningún plano existente, el trabajo bloqueado nunca se toca y un plan se añade una sola vez. Cada plano nuevo lleva su acción, cámara, duración, nota de sonido, la línea de dirección en pantalla (quién queda a la izquierda y quién a la derecha) y lo que arrastra cada persona (por ejemplo, un labio partido) para que el siguiente plano siga siendo la misma persona. Después crea las imágenes y el video como en cualquier plano: con el precio habitual mostrado antes.

**Límites, con franqueza.** El plan se basa en reglas, no en una IA: da una estructura y una redacción sólidas, no una coreografía de golpes. Mantiene la violencia en el impacto, la reacción y la consecuencia (sin sangre explícita). Lo bien que se vean los planos terminados depende del modelo de video, que es más débil en el contacto entre cuerpos, los miembros rápidos y las muchedumbres; por eso cada plano contiene una sola cosa. Aún no se ha evaluado con renders reales. Los planes anteriores aparecen en **Planes anteriores** y se conservan con la película (`choreography/`); quitar uno lo aparta.

## Fondos desordenados o cambiantes

A un modelo de imagen solo se le dice lo que la película dice de un lugar. Si un lugar es solo «Parque infantil - Día», inventa desde cero la valla, los árboles, las mesas y el edificio, y los inventa de forma distinta en cada plano. Las cosas finas y repetitivas (una valla de malla, rejilla, ladrillo, hojas, césped) son lo más difícil para él y se convierten en una textura emborronada, ruidosa o rayada, sobre todo en una forma muy ancha como 21:9 a 4K.

- **Describe tus lugares.** En **Reparto y mundo, Lugares**, escribe qué hay y dónde (la valla a la izquierda, el edificio de ladrillo detrás, dos mesas azules a la derecha del centro, un árbol grande en el borde derecho), rellena los campos de **Distribución** y añade una **imagen** del lugar (**Crear las imágenes que faltan...** en la Biblioteca hace una; primero se muestra su precio). Encima de las imágenes, FilmCrafter te avisa cuando un lugar no tiene nada de esto, y **Rellenar desde la historia (gratis)** escribe las propias palabras de la historia sobre él como punto de partida.
- **Fondos suaves.** En un plano sobre personas (no una vista amplia, y no cuando elegiste el enfoque), ahora cada solicitud pide un fondo ligeramente desenfocado y que los patrones finos se mantengan suaves. Elige enfoque **poco profundo** en un plano en la pestaña Cámara para asegurarte; elige enfoque profundo cuando el lugar sea el tema.
- **Menos hojas, más espacio.** Cuando hay dos o más personas en un plano, van con él dos hojas de cada una (cuatro para una sola persona), para que el lugar y el plano anterior no queden desplazados.
- **Elige la forma para la imagen.** Una imagen 16:9 conserva el detalle fino mejor que 21:9; haz unas cuantas versiones y elige.
- El **ruido de fondo en la película terminada** también se puede reducir con **Igualar color: Reducir un poco el ruido**.

## Profundidad de campo y cortes J y L

**Profundidad de campo.** En la pestaña **Cámara** de un plano, **Profundidad de campo** funciona como la apertura de una lente real: **Muy poco profunda (aprox. f/1.4)** mantiene nítidos solo los ojos (o un detalle) y funde todo lo demás en un velo suave; **Poco profunda (aprox. f/2.8)** mantiene nítido al sujeto y el fondo suavemente desenfocado; **Media (aprox. f/5.6)** mantiene nítidas a las personas y lo que está cerca de ellas; **Profunda (aprox. f/11)** mantiene todo nítido, cerca y lejos, así que el lugar se lee con la misma claridad que las personas. La elección va en la solicitud de imagen y video con esas palabras. En **Automático**, los planos sobre personas tienen un fondo suavemente desenfocado y las vistas amplias no se tocan. Los modelos siguen esta redacción más que obedecerla, así que revisa la imagen.

**Cortes J y L.** En la pestaña **Voz** de un plano con diálogo, dos controles deslizantes (de 0 a 2 segundos cada uno) definen cómo se une su sonido con la imagen. **La frase empieza antes de la imagen** es un *corte J*: se oye a la siguiente persona justo antes de verla. **La frase continúa sobre la imagen siguiente** es un *corte L*: sigues con la voz de quien habla mientras la película muestra a quien escucha. Se usan al exportar la película, con tus grabaciones y frases dichas; la grabación no cambia y las imágenes se quedan exactamente donde están. Una frase no puede empezar antes del inicio de la película. Cuando la entrada o la cola se solapan con otra frase, se oyen juntas, así que escucha el montaje (**Vista previa**) y acórtala si las personas se pisan.

## El siguiente paso y «¿Está lista esta película?»

Bajo el encabezado de la película, una línea fina dice **lo siguiente que hay que hacer**, con un botón que te lleva allí. Sigue el orden en que se hace una película: primero un arreglo (un plano demasiado corto para su propia frase), luego las imágenes de tu reparto, las voces, los fotogramas clave, el video, la aprobación y la exportación. **Las N cosas** abre **¿Está lista esta película?**: todo lo que sigue pendiente, cada cosa con su motivo y un botón. Un plano demasiado corto para su frase tiene **Alargar a X s**, que fija su duración con un clic y ofrece **Devolverlo**. Nada de esto crea ni compra nada: un paso que cuesta dinero te manda a **Crear**, donde se muestra antes el precio y no empieza nada hasta que confirmas.

![¿Está lista esta película? Un arreglo con un cambio de duración de un clic y luego lo que conviene hacer antes de gastar dinero](img/film/ready.png)

## Plan de sonido y ocultar imágenes

**Plan de sonido (Planos, Plan de sonido...).** Para cada plano dice cómo se hará la voz y por qué, lo más estricto primero: **Necesita una voz** (alguien habla en pantalla y una frase aún no tiene grabación), **El modelo habla**, **El modelo sigue la grabación**, **Superpuesta al exportar**, **Voz en off** y **Sin voz**. Una frase marcada como `(V.O.)` u `(O.S.)` en tu guion, o dicha por un narrador, es una voz en off: nadie en pantalla la dice, así que la imagen se hace en silencio y la voz se mezcla al exportar. Debajo del plan ves cuántas frases aún necesitan voz, cuánto usaría decirlas con tus voces de ElevenLabs y cuántos intentos conviene prever (Borrador o Final). Cada plano tiene una opción **Habla en pantalla** (Automático, Alguien habla en pantalla, Nadie habla en pantalla); **Marcar los planos de voz en off como silenciosos en pantalla** la fija para los planos de voz en off que no hayas definido tú. El plan también dice cuánto costaría **crear el video de los planos con personas hablando** con el modelo que usaría Auto, incluida la pasada de sincronización labial, a partir de las propias tablas de precios de la aplicación (se nombra un plano sin precio y entonces la cifra es un mínimo). Nada de esto crea ni compra nada; grabar y decir las frases se sigue haciendo en la pestaña Voz y en Voz en off, donde se muestran los precios antes.

**Cuándo cae cada voz.** La segunda pestaña del Plan de sonido muestra, para cada plano con voz, la imagen como una banda gris, un corte J antes y un corte L después (rayados) y la voz de cada persona como un bloque de color exactamente donde la coloca la mezcla de la película. Un bloque rayado aún no tiene grabación, así que su duración es una estimación a partir del texto. Un plano cuyas voces pasan de su final aparece con contorno rojo y los segundos que se cortan. **Reproducir las voces** lee en orden las grabaciones del plano.

![Cuándo cae cada voz: la grabación de Sarah, la voz estimada de John y las voces que pasan del final del plano](img/film/dialogue-timing.png)

![El Plan de sonido: primero un plano que necesita voz, luego una voz en off con su recomendación y el botón Marcar](img/film/sound-plan.png)

**Ocultar imágenes.** **Lo que recibe el modelo** y **Referencias** en el panel de un plano tienen un enlace **Ocultar imágenes**. Oculta las miniaturas en todos los lugares donde aparecen, para dar espacio al panel, y **Mostrar imágenes** las recupera. El modelo recibe las mismas imágenes en ambos casos.

![Lo que recibe el modelo, con su enlace Ocultar imágenes](img/film/given-to-model.png)
![El mismo panel con las imágenes ocultas: solo quedan el encabezado y el enlace Mostrar imágenes](img/film/given-to-model-hidden.png)

## Composición y ritmo

**Composición (integrada en cada solicitud).** Los modelos de imagen y video ponen a las personas cerca del centro del fotograma salvo que se les diga lo contrario, y eso es lo que hace que las películas de IA se vean planas. FilmCrafter calcula dónde deben estar las personas según el tamaño del plano, quién aparece y hacia dónde mira cada una según la disposición, y lo añade a la solicitud: ojos en el tercio superior y espacio de mirada delante de la cara para una persona; tercios opuestos, mirando hacia dentro, para dos; horizonte en un tercio y capas de profundidad para un plano general; el hombro en primer término y la otra persona en el tercio opuesto para un plano por encima del hombro; lo que miran, para un punto de vista; el objeto en un tercio para un inserto. En la pestaña **Cámara** de un plano, el cuadro **Composición** muestra esas frases con la rejilla de tercios y los puntos dibujados, y el conmutador de debajo desactiva la redacción para toda la película. Si el plano tiene un panel de storyboard, el panel fija el encuadre y la redacción se omite. En las pantallas de imágenes, **Rejilla de tercios** dibuja las líneas de la regla de los tercios sobre las imágenes (solo para ti, no cambia nada).

**Arreglar.** El informe lee los cortes tal como están: duraciones de plano, tamaños de plano, diálogo y las transiciones entre planos. Ves cada escena como una fila de barras (altas para un plano largo; haz clic en una para ir a él) y una lista, con los fallos primero:

- **Estilo visual:** un plano es demasiado corto para su propio diálogo (se habla a unas 2.5 palabras por segundo, con un respiro a cada lado).
- **Nota:** un plano de menos de un segundo y cuarto aproximadamente que no es un inserto ni acción; una larga pausa en silencio; cuatro planos seguidos del mismo tamaño; efectos de transición en más de un tercio de los cortes.
- **Nota:** duraciones idénticas, una escena que no abre con un plano general, un intercambio largo sin primeros planos, un discurso largo en un solo plano, una escena mucho más rápida o lenta que el resto.

Cada hallazgo dice por qué importa y qué probar. Es un consejo: no cambia nada, y una elección deliberada es tuya.

![El informe de Ritmo: una barra por cada plano de cada escena y luego los hallazgos con un motivo y un consejo](img/film/pacing.png)

## Un tinte amarillo, ruido y piel de cera

Las imágenes y el video de IA tienen sus propios vicios: un tinte amarillo, anaranjado o dorado sobre todo (muy común en algunos modelos de imagen), piel que se ve lisa, cerosa o retocada con aerógrafo y una capa de ruido o grano. FilmCrafter actúa sobre los tres, en dos sitios.

**1. Cuando se pide una imagen o un video (automático, gratis, activado por defecto).** Ahora cada solicitud lleva una línea sencilla: color natural y fiel con un balance de blancos neutro (los blancos se ven blancos, la piel muestra su tono real, sin dominante amarilla, naranja, sepia ni dorada); piel natural con poros visibles y pequeñas imperfecciones, nunca lisa, cerosa, plástica ni retocada; una imagen limpia y nítida sin ruido digital, grano fuerte ni exceso de enfoque. A los modelos que admiten un *prompt negativo* también se les dice con palabras qué evitar. Un plano cálido a propósito (hora dorada, atardecer, luz de velas, luz de fuego, un estilo cálido) conserva su calidez: la parte del color se omite en él. La lista «Qué se enviaría» muestra la línea. Esto solo cambia las imágenes y el video creados a partir de ahora, y la redacción reduce las probabilidades en lugar de eliminarlas: ningún modelo es fiable en esto. Puedes desactivarlo para una película en **Igualar color**.

**2. Cuando se monta la película (Igualar color, gratis, para imágenes ya creadas).** Abre **Igualar color** (vista Línea de tiempo, en la barra izquierda bajo **Más**), pulsa **Mirar los planos** y luego:

- **Quitar una dominante de color que recorre toda la película.** Igualar unos planos con otros no puede eliminar un tinte que comparten *todos*, porque el plano típico también lo tiene. Esto mide el color medio de la película frente al neutro, dice lo que encontró («Esta película tira a amarillo») y mueve todos los planos una misma cantidad (tú eliges cuánto, del 20 al 100 %). Cada plano conserva sus diferencias: una escena nocturna sigue azul y un atardecer sigue cálido. Una dominante pequeña (menos de unos 3 en la escala de color) no se toca, y una corrección nunca mueve el color más de 18.
- **Reducir un poco el ruido.** Una reducción de ruido temporal y ligera.
- **Añadir un grano fino y uniforme.** Un grano fino en movimiento que disimula un aspecto demasiado liso y ceroso y unifica planos de distintos modelos.
- **Usarlo al exportar** es el interruptor general; apágalo y la película es exactamente las tomas. Tus tomas nunca se cambian: todo se aplica solo en el archivo exportado y en la vista previa.

**Lo que no puede hacer.** No puede repintar una cara: una cara cerosa sigue cerosa, solo disimulada por el grano; para eso, vuelve a crear la imagen (la nueva redacción ayuda) o usa otro modelo de imagen. Un tinte que varía de un plano a otro es trabajo de la parte de igualación de Igualar color, encima de las opciones de dominante. Se ha comprobado con imágenes de prueba, aún no con una película real.

## Cambiar, reemplazar y quitar un personaje, lugar u objeto

Hay dos sitios, y se mantienen sincronizados.

- **Biblioteca de referencias** es el hogar de tus personajes, lugares y objetos. Abre uno y, en **Imágenes**, cada imagen tiene una lista de lo que muestra (**Hoja maestra, frente, tres cuartos, lado, espalda, expresión, pose, vestuario**...), **reemplazar** (elige otra imagen que ocupe su lugar, en el mismo sitio, con la misma etiqueta y tipo salvo que los cambies) y **quitar**; **+ Añadir imágenes...** añade más. El nombre, los detalles, los estados y el vestuario se editan en el sitio. **Retirar** manda toda la entrada al historial de la biblia.
- La **Biblioteca de referencias** (Estudio, Biblioteca) enumera todo lo que se muestra a los modelos. **Editar** abre un formulario *en esa tarjeta*: el nombre, las notas y todos los archivos, con **Reemplazar...**, **Quitar** y **+ Añadir imágenes...**. Si la referencia viene de Reparto y mundo (la tarjeta lo dice), el formulario cambia la biblia, así que el cambio permanece; las demás referencias (una imagen de estilo, un objeto que soltaste, un clip para seguir) se cambian en la biblioteca, y puedes cambiar su tipo. **Quitar** en la tarjeta saca la referencia de la biblioteca.

Nunca se borra nada: una imagen que reemplazas o quitas se queda en la carpeta del proyecto, y la biblia anterior se conserva en su historial. Las imágenes ya creadas conservan las referencias con las que se hicieron; las nuevas usan las nuevas.

## Atajos de teclado

La misma lista está en el Estudio: pulsa `?` o `Ctrl+/`.

**Reproducción**

| Pulsa | Hace |
|---|---|
| `Space` | Reproducir / pausa |
| `K` | Reproducir / pausa (con J y L) |
| `J` | Retroceder 5 segundos |
| `L` | Avanzar 5 segundos |
| `Shift+←` | Retroceder 5 segundos |
| `Shift+→` | Avanzar 5 segundos |
| `Home` | Ir al inicio |
| `End` | Ir al final |
| `M` | Silenciar el reproductor |
| `F` | Pantalla completa: solo el video (Esc sale) |

**Planos**

| Pulsa | Hace |
|---|---|
| `←` | Plano anterior |
| `→` | Plano siguiente |
| `,` | Plano anterior que requiere atención |
| `.` | Plano siguiente que requiere atención |
| `Ctrl+Shift+U` | Deshacer el último cambio en un plano (aprobación, fotograma clave, fotograma final, movimiento, bloqueo) |
| `Ctrl+Shift+Y` | Rehacerlo |
| `A` | Aprobar el nuevo fotograma clave o toma de este plano |
| `E` | Abrir la pestaña Componer de este plano (inicio y final, referencias, movimiento) |
| `R` | Volver a renderizar este plano (muestra antes el precio) |

**Montaje** (el modo Editar de la línea de tiempo; el carril de montaje)

| Pulsa | Hace |
|---|---|
| `S` | Cortar el clip en el cabezal de reproducción (modo Editar) |
| `Delete` | Quitar el clip elegido y dejar un hueco |
| `Shift+Delete` | Quitar el clip elegido y cerrar el hueco |
| `Q` | Recortar el inicio del clip elegido hasta el cabezal |
| `W` | Recortar el final del clip elegido hasta el cabezal |
| `B` | Poner un marcador en el cabezal |

**Paneles**

| Pulsa | Hace |
|---|---|
| `Y` | Abrir o cerrar el panel Capas |
| `T` | Añadir una capa de texto en el cabezal |
| `H` | Ocultar o mostrar la capa seleccionada |
| `Ctrl+K` | Comando del Director |
| `Ctrl+I` | Mostrar u ocultar el inspector |
| `Ctrl+J` | Mostrar u ocultar la línea de tiempo |
| `Ctrl+Shift+J` | Línea de tiempo compacta o a toda altura (en modo Editar) |
| `Ctrl+Shift+P` | Paleta de comandos: encontrar cualquier acción o plano |
| `?` | Esta lista (también Ctrl+/) |
| `Ctrl+Z` | Deshacer el último cambio en las capas (con el panel Capas abierto); si no, en el montaje, una corrección de color o un estilo guardado |
| `Ctrl+Shift+Z` | Rehacerlo |
| `Ctrl+Y` | Rehacerlo (igual que Ctrl+Shift+Z) |

**Sonido**

| Pulsa | Hace |
|---|---|
| `Shift+M` | Activar o desactivar el sonido propio de este plano |

**Proyecto**

| Pulsa | Hace |
|---|---|
| `F1` | Documentación |
| `Ctrl+N` | Nuevo video musical |
| `Ctrl+O` | Abrir proyecto |
| `Ctrl+S` | Guardar |
| `Ctrl+Shift+S` | Guardar como |
| `Ctrl+E` | Exportar |
| `Ctrl+1` | Modo Simple |
| `Ctrl+2` | Modo Director |
| `Ctrl+,` | Ajustes |

## Cuando algo sale mal

- **«Elige primero un modelo» o «Sin proveedor».** Abre Ajustes y añade una clave, o elige un modelo en Plan y presupuesto.
- **Una imagen tiene mal las manos o una cara.** Pulsa *Revisar manos y caras* en Imágenes y luego *Crear más* en la tarjeta marcada, o corrige solo la mano en la vista Línea de tiempo (las herramientas de fotograma clave).
- **No se crea nada.** Mira el indicador de cola en la barra superior del Estudio; un trabajo que falló muestra por qué. No se cobra nada por un trabajo que falló antes de ser aceptado.

- **«Todavía hay un render en curso».** Una película con límite de gasto envía un trabajo de pago cada vez mientras se desconoce el costo del que está en marcha. Espera a que termine y envía el siguiente. No se envió ni se cobró nada.
- **Un precio parece el doble de lo que esperabas.** Algunos modelos solo hacen tomas de 5 o 10 segundos. Revisa la **Duración** del plano: el precio es el de la toma que realmente se hará.
- **Un proyecto de video musical no se abre.** FilmCrafter hace películas. Ábrelo en PULSEFRAME; los terminados también se abren en el Estudio de aquí.
- **Windows advierte sobre el instalador.** Aún no está firmado (no hay certificado). Elige *Más información > Ejecutar de todas formas* si confías en el archivo.

## Películas de anime y dibujos animados 2D

Elige el tipo de película una vez, al crearla, y cada paso posterior empieza con ese estilo.

**Dónde:** Inicio → **Película de anime** o **Película de dibujos animados 2D** (o **Nueva película** → *¿Qué tipo de película es?*). Elige un estilo; cada uno muestra un dibujo de ejemplo y su descripción. Puedes cambiarlo después en **Historia → Tipo de película**. No se redibuja nada ya creado, y una película sin nada elegido funciona exactamente como antes.

Lo que sigue a la elección: el estilo se escribe en **Reglas y estilo** (así que el Reparto, el Mundo y cada imagen nueva parten de él), el título de la película lo muestra en cada etapa y la **Escena de acción** se abre con él. Viaja con la película cuando mueves la carpeta o la empaquetas para otro equipo. *Acción real u otro* mantiene los estilos habituales.

### Tutorial: una película de anime

1. Inicio → **Película de anime**, elige un estilo (por ejemplo *Acción shonen*), trae tu guion o idea y **Crear**.
2. **Reparto y mundo**: crea la imagen de cada persona. Se dibuja con ese estilo; revisa la cara, el pelo y la ropa, y bloquea las que te gusten.
3. **Planos → Escena de acción**: elige los dos bandos, la secuencia (*Inversión de gravedad*, *Choque de energía*, *Duelo aéreo*) y **Planificar**. Obtienes nueve momentos: enfrentamiento, la señal, anticipación, embestida, contraataque, impacto, inversión, reconocimiento, quietud.
4. **Cómo se mueve**: elige una Personalidad de animación (por ejemplo *Ágil*) y ajusta lo que quieras. **Sugerir lento, pausa y aceleración** propone un ritmo para cada momento (los impactos se sostienen, la embestida acelera); nada cambia hasta que aceptes.
5. En cada momento, en *Interpretación, cámara y efectos*: postura (ataque, defensa, contraataque, recuperación), ritmo, ciclo de caminata y los efectos *Líneas de velocidad*, *Anillo de choque*, *Explosión de energía*, *Escombros*.
6. Opcional: **Elegir dibujos** para montar una animática muda y luego **Exportar tableros** (gratis).
7. **Añadir los planos a la película**, crear imágenes y luego video. Cada precio se muestra antes y espera tu sí.
8. **Previsualizar recortes en la línea de tiempo → Aplicar recortes**: los nueve planos se cortan a los fotogramas del plan, y todo lo posterior avanza. Deshacer recupera el montaje anterior.
9. Exporta.

### Tutorial: una película de dibujos animados 2D

1. Inicio → **Película de dibujos animados 2D**, elige un estilo (por ejemplo *Manguera de goma*) y crea.
2. Reparto y mundo como arriba.
3. **Planos → Escena de acción** con *Gravedad retardada*, *Bumerán* o *Sorpresa de resorte*: planteamiento, preparación, lanzamiento, espera, doble mirada, revelación, caída, cara de póquer, remate.
4. **Cómo se mueve**: *Saltarín*, *Elástico* o *Cara de póquer*. **Pausas cómicas** sostiene los momentos de espera, revelación y cara de póquer 3 fotogramas por paso; **Cadencia** fija de uno en uno, de dos en dos o de tres en tres.
5. Diálogo: asigna a un momento quién habla y una frase. Las voces grabadas se colocan en la película al exportar; **el recorte de tiempos rechaza una película con voces grabadas o una canción**, para que los labios y las entradas no se desfasen. Ajusta primero los tiempos y luego añade el sonido.
6. Exporta como arriba.

### Qué hace cada control

| Control | Cambia |
|---|---|
| Cadencia | La exposición de cada momento (de uno en uno, dos en dos, tres en tres): la película de tableros y la línea de tiempo la siguen. |
| Pausas cómicas | Fotogramas sostenidos en los momentos de reacción y revelación (3 por paso). Quitarlos restaura la duración; una duración que escribiste nunca se toca. |
| Compresión, anticipación, sobrepaso, estela, cara | La redacción con la que se piden las imágenes y los videos. |
| Postura, ritmo, ciclo de caminata | Redacción por momento. El ritmo se puede sugerir para los nueve momentos. |

Aún no hecho: adjuntar a un momento una imagen de referencia de pose o postura; una biblioteca de ciclos de caminata dibujados (una caminata es una instrucción con nombre para el modelo, no un ciclo guardado); explosiones de energía y destrucción como efectos simulados reales (son efectos dibujados en los tableros y redacción en el prompt).

### Modelos de video para animación (revisados el 2026-12-20)

| Modelo | Ids del proveedor | Estado |
|---|---|---|
| **Kling 4.5 Preview** | fal `kling/v4.5-preview/image-to-video`; Kie `kling/v4-5-preview-image-to-video` | Forma de la solicitud comprobada con el esquema público de cada proveedor: primer fotograma, último opcional, duración, resolución; **sin imágenes de referencia**. **Aún no se ha hecho ningún render real**, así que está marcado como no probado. Solo se elige por su nombre; ningún preajuste lo selecciona. |
| Kling 3.0 Omni | Kie | Lo usa el Modo Simple en Kie.ai desde que Kie dejó de listar Seedance 2 (diciembre de 2026). |
| Seedance 2 | Kie | Kie.ai no lo lista en diciembre de 2026; nunca se envía. |

Los precios no se volvieron a comprobar en esa fecha; FilmCrafter muestra el precio actual antes de cada render.

### Solución de problemas

- **«Reemplaza los dibujos que faltan o están dañados del momento N»**: un archivo de dibujo se movió, cambió o dañó. Vuelve a adjuntarlo (Elegir dibujos); los dibujos se guardan según su contenido, así que una copia de la película los lleva.
- **«Vuelve a abrir el plan más reciente»**: el plan cambió desde que lo abriste (otra ventana, o un Guardar entretanto). Vuelve a abrirlo; no se perdió nada.
- **«El montaje cambió. Previsualiza de nuevo.»**: editaste la línea de tiempo después de previsualizar los recortes. Previsualiza otra vez y aplica.
- **«Esta edición podría mover audio grabado»**: la película tiene una canción o voces grabadas. Aplica los tiempos antes de añadir sonido, o déjalo así.
- **«Hay un inserto sobre una parte que se recortaría»**: aparta primero ese clip de B-roll de los nueve planos.
- **«La adición de planos se detuvo a medias»**: los planos ya añadidos se volvieron a retirar (están en la carpeta de eliminados de la película). Nada más cambió; inténtalo de nuevo.
- **Un trabajo aparece como *incierto***: la conexión se cortó durante el envío, así que el proveedor puede haber cobrado o no. Nunca se vuelve a enviar solo; revisa el panel del proveedor y elige *Volver a comprobar* o *Reintentar*.
- **El estilo no llegó a las imágenes antiguas**: un estilo se aplica a lo que se crea a partir de ahora. Rehaz una imagen para verlo.

### IA y consejos

**Dónde:** *Planos → IA y consejos…*. Es gratis y de solo lectura (lo único que cambia es el bloqueo del modelo de imagen, y solo cuando pulsas su botón).

- **Esta película ahora.** Si hay un acuerdo de producción firmado y cuánto queda, el presupuesto y el **bloqueo del modelo de imagen**. Dos modelos de imagen dibujan a la misma persona de forma distinta, así que una película cuyos fotogramas clave salen de varios se desvía. *Bloqueado* hace que un solo modelo dibuje todas las imágenes (la primera lo fija) y rechaza otro antes de enviar o cobrar nada; *Desactivado* es el valor por defecto y no cambia nada.
- **El estilo de la película.** Qué está definido y qué falta (el estilo, las reglas de estilo, una imagen de referencia de cada persona que aparece en un plano, un solo modelo de imagen) y dónde un plano puede haberse desviado: un fotograma clave hecho con otro modelo, o una persona sin imagen de referencia. Solo lo señala.
- **Mejores copias.** *Mirar mis tomas* mide tres fotogramas de cada toma y enumera las menores que el tamaño de exportación, o mucho más blandas o granuladas que el resto de la película, con la herramienta de ampliación que convendría. Nunca inicia una ampliación; cada una muestra antes su precio.
- **Qué puede hacer cada parte de la IA.** Todas las solicitudes de imagen y video, las más recientes primero, con el precio solo donde el proveedor lo informó.
- **Qué puede hacer cada parte de IA.** Para cada parte: qué hace, qué sale de este equipo, qué cambia, si puede gastar, cómo sigues al mando y cómo deshacerlo.

### Director de video

**Dónde:** *Estudio → Herramientas → Director de video*. Gratis y de solo lectura.

Enumera los planos en los que el modelo de video que usas dejaría algo fuera, y dice qué, con palabras sencillas: *el plano dura 60 s y la toma más larga es de 45 s: se haría en 2 tomas unidas*, *no admite imágenes de referencia: se omitirían 3 (Mara, Roof, Axe)*, *no admite imagen final*. **Comparar los modelos** muestra todos los modelos que la aplicación puede usar para ese plano, el que mejor encaja primero, con el precio por segundo publicado por el proveedor (la resolución más cara, para no subestimar nunca un precio) y marca una versión preliminar, un modelo para el que no tienes clave y un modelo sin documentación registrada. Los modelos que la aplicación aún no puede usar se enumeran aparte y nunca se ordenan.

Nunca cambia tu modelo. Si otro encaja mejor, lo dice, y tú lo cambias en Rutas. **Probar una toma** debajo es la calculadora anterior para una toma que estés planificando.

### Imágenes de pose y ciclos de caminata (Anime y Dibujos animados 2D)

Ambos están en *Escena de acción…*, en el momento que tengas abierto. Ninguno renderiza, envía ni cobra nada.

- **Imagen de pose…** (después de añadir el plan a la película). Elige una imagen de la posición del cuerpo que debe mostrar este momento, como una guardia o un aterrizaje. Va con ese único plano y le dice al modelo que iguale solo la posición, no los colores, el estilo ni la cara. *Quitar imagen de pose* la retira.
- **Ciclos de caminata.** Abre *Ciclos de caminata*, pon nombre a un bucle, elige su tipo y sus dibujos (de 2 a 24, en orden). Más tarde, elige el ciclo y pulsa *Usar en el momento*: los dibujos de ese momento pasan a ser el bucle, repetido hasta llenar el momento. Usar un ciclo reemplaza solo los dibujos de ese momento. Si no se puede leer una imagen, no se guarda nada.
- **Supervisor.** Los hallazgos de ADN visual (un fotograma clave hecho con otro modelo de imagen, una persona sin imagen de referencia) se enumeran en *ADN visual*. Acéptalos o ignóralos; no se cambia nada por ti.

### Películas en 3D estilizado

En la pantalla **Nueva película** (o en **Historia** para una película existente), elige *3D estilizado* y uno de sus doce estilos. El estilo se escribe en *Reglas y estilo*, así que el Reparto, el Mundo, los planos y las imágenes parten de él, igual que en Anime y Dibujos animados 2D. No añade tableros de Escena de acción: son para animación dibujada, así que *Escena de acción…* sigue ofreciendo Anime y Dibujos animados 2D. *Acción real u otro* es la opción para todo lo demás. Cambiar el estilo de la película nunca cambia las imágenes ya creadas.

## Actualizaciones

FilmCrafter pregunta a GitHub una vez al día si hay una versión más nueva (puedes desactivarlo en **Ajustes → Actualizaciones**; GitHub solo sabe que este equipo preguntó). Nada se instala solo. Cuando haya una versión nueva, pulsa **Instalar**: FilmCrafter guarda una copia del estado de tus películas recientes, descarga la versión, se cierra, la instala y vuelve a abrirse. Tus películas y claves no cambian. Se rechaza cualquier descarga que no esté firmada con la clave de actualización de FilmCrafter. No empieza mientras haya renders en curso. Las copias anteriores a la 0.72.0 hay que instalarlas a mano una vez.

## Modo ligero

En **Ajustes → Modo ligero** puedes quitar desenfoques y movimiento para que funcione con más soltura en portátiles y equipos antiguos. **Automático** (por defecto) lo activa si el equipo tiene menos de 12 GB de memoria o cuatro hilos de procesador o menos. Los indicadores de progreso siguen moviéndose. Solo cambia el aspecto de las pantallas, no tu vídeo.

Con el modo ligero activado, FilmCrafter además crea copias pequeñas de vista previa de los clips grandes al abrir un proyecto, para que la reproducción sea más fluida (la película terminada nunca las usa).

**Exportación rápida** (en el mismo sitio) usa el chip de vídeo del equipo (NVIDIA, Intel, AMD o Apple) para la imagen principal. Es mucho más rápida y el archivo es algo más grande. **Automático** la activa junto con el modo ligero; si el chip no funciona, se usa el procesador como antes.
