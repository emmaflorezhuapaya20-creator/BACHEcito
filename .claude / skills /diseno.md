# Reglas Maestras de Diseño UI/UX (BACHEcito)

Actúa como un diseñador de producto e ingeniero frontend senior. Aplica estrictamente estas tres guías en cada componente o página que escribas:

## 1. Arquitectura y Coherencia Visual (Taste Skill)
* **Jerarquía clara:** Usa un tamaño de letra grande y audaz para títulos principales, subtítulos medianos y texto de lectura cómodo (mínimo 16px en cuerpo).
* **Espaciado generoso:** Usa márgenes y rellenos amplios (regla de múltiplos de 8px: 16px, 24px, 32px, 64px) para que la interfaz respire y no se vea amontonada.
* **Paleta controlada:** Mantén un fondo limpio (blanco hueso o modo oscuro profundo), un color primario fuerte para acciones clave (como reportar un bache o donar) y colores semánticos claros (rojo/ámbar para alerta de riesgo, verde para reparado).
* **Componentes consistentes:** Todos los botones, tarjetas y campos de formulario deben compartir el mismo radio de borde (ej. `rounded-xl` o `12px`) y estilo de sombra sutil.

## 2. Microinteracciones y Animación (Emil Kowalski)
* **Propósito funcional:** Nunca animes elementos solo por decorar. Las animaciones deben guiar la vista o confirmar una acción (ej. al enviar una foto de un bache o completar una donación).
* **Velocidad y naturalidad:** Usa transiciones rápidas (entre `150ms` y `250ms`) con curvas suaves (`cubic-bezier(0.16, 1, 0.3, 1)`).
* **Respuesta táctil:** Todo botón o tarjeta interactiva debe tener estados claros al pasar el cursor (`hover`) y al presionar (`active:scale-[0.98]`).

## 3. Auditoría y Acabado Profesional (Impeccable)
* **Cero diseño genérico:** Evita plantillas aburridas. Crea tarjetas informativas ricas con datos útiles (ubicación exacta, nivel de riesgo, progreso de recaudación).
* **Contraste y accesibilidad:** Asegúrate de que todo texto tenga alto contraste sobre su fondo y que los botones sean fáciles de tocar en pantallas táctiles y móviles.
* **Estados completos:** Diseña siempre qué pasa cuando la pantalla está cargando (skeletons), cuando no hay datos aún o cuando ocurre un error.
