# WhatsApp Business — reglas de plataforma

**Estado de verificación: PARCIAL, consultado 2026-12-05.** Verificar cada trimestre. Las tarifas y fechas de precios cambian: se consultan en la página vigente antes de usarlas. Lo que dice «pendiente» o «no encontrado» no se usa.

Fuentes leídas:
- PR: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing (textual hasta la sección «Prior updates»; el resto, por resumen)
- TO: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview
- TC: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization
- NT: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages (anuncio de cambios de precios)
- CO: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components (leída completa, segunda consulta)
- TR: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review (leída completa)
- TQ: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-quality (leída completa)
- ML: https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits (leída completa)
- PO: https://whatsappbusiness.com/es-la/policy/ (Política de mensajes de WhatsApp Business, versión en español, actualizada el 23-sep-2026; la versión en inglés no se leyó)

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Ventana de atención al cliente | verificado | Un temporizador de 24 horas que se abre cuando la persona escribe o llama a la empresa y se reinicia con cada mensaje o llamada nueva. Dentro de la ventana se pueden enviar mensajes que no son plantillas | PR, NT, TO |
| Fuera de la ventana | verificado | Solo se pueden enviar plantillas; los mensajes que no son plantillas no sirven para iniciar contacto | TO, NT |
| Ventana de punto de entrada gratuito | verificado | La abre un mensaje desde un anuncio de clic a WhatsApp; los mensajes enviados en ella no se cobran; puede mantenerse abierta hasta 7 días | PR |
| Categorías de plantillas | verificado | Marketing (la más flexible: concientización, ventas, remarketing, relación); Utilidad (suele activarla una acción o solicitud de la persona; sin contenido promocional; específica de la persona o esencial para ella); Autenticación (códigos de un solo uso, solo con plantilla de la biblioteca y botón de código) | TC |
| Recategorización | verificado | Una plantilla de utilidad que WhatsApp considera de marketing se aprueba como marketing (desde abril de 2025). Hay medidas escalonadas ante uso indebido de la categorización (advertencia, limitación, restricción); las apelaciones están abiertas 60 días | TC |
| Aprobación de plantillas | verificado | Revisión automática al crear o editar; estados APPROVED, PENDING, REJECTED; «puede tardar hasta 24 horas»; solo se envían las aprobadas; rechazo por categoría incorrecta con motivo INCORRECT_CATEGORY | TO, TC |
| Motivos habituales de rechazo | verificado | Parámetros mal formados (llaves sin cerrar, caracteres como #, $ o %, no secuenciales, plantilla que empieza o termina con un parámetro, demasiados parámetros para el largo); violar políticas de comercio o de negocio; pedir datos sensibles (tarjeta completa, documentos de identidad); contenido abusivo o amenazante; texto del cuerpo o pie igual al de otra plantilla existente (no aplica a autenticación); exceder límites de caracteres | TR |
| Revisión: plazos y apelación | verificado | Revisión automática y manual, hasta 24 horas; las plantillas con variables necesitan valores de ejemplo; las apelaciones llevan ejemplo y se resuelven en 24 horas | TR |
| Calidad de plantilla | verificado | GREEN (alta), YELLOW (media), RED (baja), UNKNOWN (pendiente; se puede enviar) | TQ |
| Consentimiento (opt-in) | verificado | Se puede contactar solo si la persona entregó su número o usuario **y** la empresa obtuvo permiso de opt-in; la empresa es la única responsable de cómo lo obtiene y de cumplir la ley aplicable. Mejor práctica: opt-in separado por categoría de mensaje | PO |
| Baja (opt-out) | verificado | Hay que respetar toda solicitud de bloquear, detener o dejar de recibir mensajes, dentro o fuera de WhatsApp; se recomiendan flujos claros de baja | PO |
| Límites de envío (por portafolio comercial) | verificado | Un portafolio nuevo parte en 250 destinatarios únicos por ventana móvil de 24 horas fuera de la ventana de atención; escalones: 2.000, 10.000, 100.000 y sin límite. Se sube verificando la empresa, por verificación de socio, o con 2.000 mensajes entregados en 30 días con plantillas de calidad alta. Escalado automático (desde 2.000): calidad alta y uso de al menos la mitad del límite en 7 días; el aumento llega en unas 6 horas. El límite es compartido por todos los números del portafolio | ML |
| Calidad del número de teléfono (verde/amarillo/rojo) | **no encontrado** | No figura en las páginas leídas | — |
| Plantillas: nombre y variables | verificado (parcial) | Nombre hasta 512 caracteres (minúsculas, números y guion bajo); variables nombradas o posicionales; hasta 100 plantillas por hora por cuenta | TO |
| Plantillas: componentes y largos | verificado | Solo el cuerpo es obligatorio. Encabezado de texto: máx. 60 caracteres, uno por plantilla. Cuerpo: máx. 1.024 caracteres. Pie: máx. 60. Botones: hasta 10 en total; respuesta rápida hasta 10 (texto máx. 25; deben ir agrupados); URL hasta 2 (texto 25, URL 2.000); teléfono 1 (texto 25, número 20); copiar código 1 (máx. 20). Con más de 3 botones se muestran dos y «Ver todas las opciones» | CO |
| Plantillas por cuenta | verificado | Portafolio sin verificar: 250 plantillas; verificado con nombre aprobado: hasta 6.000 | TO |
| Modelo de precios | verificado | Cobro por mensaje desde el 1-jul-2025, según categoría y país del destinatario; los mensajes de la persona a la empresa no se cobran | PR |
| Mensajes de servicio y de utilidad dentro de la ventana | verificado | Hasta el 30-sep-2026 no se cobraban. Desde el 1-oct-2026 se cobran por mensaje, con un nivel gratuito de 1.000 mensajes de servicio por mes y por número (sin acumulación). Hay que tener un método de pago cargado o los mensajes de servicio dejan de entregarse | PR, NT |
| Tarifas | **no se registran aquí** | Cambian; consultar la tabla vigente de la plataforma. Los importes del anuncio son estimaciones de Meta | NT |
| Exención para entidades públicas y sin fines de lucro | **solo por resumen** | El resumen indica que los mensajes de servicio siguen gratis solo para organismos públicos y organizaciones comunitarias sin fines de lucro elegibles, hasta el 31-dic-2027. No se usa hasta leerlo textualmente | PR |
| Política en inglés | **no leída** | La dirección en inglés redirige a la versión en español ya leída (PO) | — |

## Plantilla de pedido de aprobación

| Campo | Contenido |
|---|---|
| Nombre interno | — |
| Idioma | — |
| Categoría propuesta | La confirma la plataforma, no esta skill |
| Texto con variables | — |
| Ejemplo de cada variable | — |
| Prueba de opt-in | origen y fecha |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`
