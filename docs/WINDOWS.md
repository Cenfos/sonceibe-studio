# Studio para Windows

La aplicación Tauri 2 abre Studio en WebView2 y conserva su propia sesión. **Actualizar Studio**, en el inicio, recarga la versión web publicada. Las funciones del editor reciben los cambios al abrir la aplicación o pulsar ese botón. Una actualización del instalador es necesaria cuando cambia el programa de Windows.

## Vídeos y letras en el PC

- **Vídeos guardados** reúne las exportaciones nuevas de escritorio y los archivos de la carpeta que elijas. Puedes reproducirlos y abrir el proyecto original desde una exportación. Los vídeos que sólo están en una carpeta se pueden abrir como material de un proyecto nuevo. Guarda el `.scs` y conecta una carpeta de trabajo para conservar copias editables fuera de la lista de recientes.
- **Crear letras** abre un editor con borradores locales, secciones de canción y guardado de archivos TXT o LRC. En pantallas amplias abre en cuatro columnas y puedes cambiar la distribución en **Vista**, en la barra lateral. **Estribillo** permite crearlo, guardarlo en el borrador e insertarlo donde esté el cursor con la etiqueta `[Estribillo]`. **Editar estribillo** actualiza el texto para las próximas inserciones. El botón **Guardar en el Dispositivo** abre el selector de archivos cuando está disponible. Los LRC que abras conservan sus marcas de tiempo. El instalador añade **SonCeibe - Crear letras** al menú Inicio de Windows. También se puede abrir sin conexión desde el menú **Studio → Crear letras sin conexión**. Sus borradores se pueden mover entre el PC y la web como archivos.

Al escribir o pegar una letra, las columnas se llenan de izquierda a derecha. Al borrar líneas, las columnas siguientes ocupan el hueco. **Ctrl+Z** deshace la edición y recupera la distribución de la letra en las columnas. Si sobra texto, se puede desplazar la última columna. Al salir de un borrador con cambios, puedes guardarlo, descartar los cambios o seguir editándolo. Guarda con otro nombre para crear una copia en **Tus borradores** y usa **Guardar en el Dispositivo** para guardar un archivo con el nombre que elijas. El nombre **SonCeibe Studio** de la cabecera vuelve al inicio.

Para borrar una canción de **Tus borradores**, ábrela y pulsa **Eliminar borrador**. Revisa el nombre y confirma con **Eliminar**.

En el editor web, **Abrir en Studio** crea un proyecto con el título y los versos de la canción. Si abriste un LRC, Studio conserva sus marcas de tiempo. En pantallas amplias, los botones de sección siguen el orden de la canción, de **Intro** a **Final**. En pantallas estrechas, **Intro**, **Preestribillo**, **Instrumental** y **Final** están en **Más secciones**. Las etiquetas se muestran en rojo en el editor. **Copiar para Suno** prepara una versión con etiquetas como `[Verse]`, `[Chorus]` y `[Outro]` para pegarla en el campo de letras de Suno.

**Estrofa** inserta la siguiente marca numerada, como `[Estrofa 1]` o `[Estrofa 2]`. Al copiar para Suno se convierten en `[Verse 1]` y `[Verse 2]`. El editor abre en **Galego** si todavía no has elegido un idioma. En la esquina superior derecha puedes elegir **Galego** o **Español**. Esa opción cambia la interfaz, el corrector y el repertorio de sinónimos. Haz doble clic en una palabra para consultar sinónimos, o coloca el cursor sobre ella y pulsa **Alt+↓**. Las palabras subrayadas en rojo también muestran alternativas ortográficas. **Ignorar en esta letra** quita el subrayado en el borrador actual. **Guardar en mi diccionario** reconoce la palabra en tus otros borradores del mismo idioma. Ambas opciones se guardan en este dispositivo y se pueden deshacer en el mismo panel. Las correcciones las haces tú.

El panel indica la fuente de los sinónimos que muestra, Galnet para gallego u OpenThesaurus para español, y el infinitivo cuando lo usa para buscar un verbo conjugado. **Consultar en la Real Academia Galega** o **Consultar en la RAE** abre la entrada oficial en el navegador.

## Compilar

Instalar Rust estable MSVC, herramientas C++ de Visual Studio y WebView2. Instalar CLI con `cargo install tauri-cli --version "^2" --locked`.

En PowerShell, definir `$env:STUDIO_DESKTOP_URL="https://sonceibe-studio.vercel.app/studio"` y ejecutar `npm run desktop:build`. El instalador se genera en `src-tauri/target/release/bundle/nsis/`. Conserva este origen al publicar nuevas versiones para que WebView2 siga accediendo a la sesión y a los proyectos de instalaciones anteriores.

Para desarrollar, ejecutar `npm run dev` y, en otra terminal, `npm run desktop:dev`.

Alternativamente, ejecutar el workflow manual **Windows installer**. Descargar su artefacto; el workflow no publica un enlace público. La primera compilación todavía debe validarse en Windows, incluyendo importación de .scs, audio, fotografías, exportación MP4, cierre y reapertura.

## Descarga web

La ruta `/download/windows` comprueba la sesión de Studio antes de leer el instalador desde Vercel Blob privado. Sin sesión, pide acceso y continúa automáticamente al entrar. Con sesión, descarga directamente sin otra pregunta. El middleware conserva el destino y solo admite esta ruta como retorno.

Almacén conectado: `studio-windows-installers` (privado, Frankfurt). El token `BLOB_READ_WRITE_TOKEN` se inyecta en el servidor desde la conexión de Vercel. El objeto es `windows/SonCeibe-Studio-Setup.exe`. No usar variables NEXT_PUBLIC ni alojar el instalador en public/.

Al publicar una nueva versión, compilar con el workflow **Windows installer**, validar el resultado y sustituir ese objeto privado. El workflow se ejecuta manualmente o al actualizar los archivos de escritorio en `codex/windows-desktop`. Los artefactos de Actions caducan a los 14 días; el objeto de Blob conserva la descarga publicada.

Las respuestas de descarga son privadas y sin caché. Sin instalador, la ruta devuelve 503; ante un fallo de almacenamiento, devuelve 502 sin revelar credenciales. La aplicación de escritorio utiliza https://sonceibe-studio.vercel.app.

El instalador necesita un certificado de firma de Windows para distribuirse firmado. Las actualizaciones del programa de Windows siguen el flujo de publicación del instalador. El editor de vídeo obtiene sus cambios mediante la actualización descrita arriba.

Referencia: https://v2.tauri.app/distribute/windows-installer/
