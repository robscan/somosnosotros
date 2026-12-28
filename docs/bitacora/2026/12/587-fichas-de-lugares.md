# 587 · OL-553 · Fichas de lugares completas: los que tienen exposiciones abiertas en Ciudad de México y Oaxaca

**Versión pública; el completo (páginas leídas, fotos candidatas, la lista ficha por ficha y los guiones) está en
`~/Proyectos/somosnosotros/privado/investigaciones/fichas-lugares-2026-12-27/`** (regla 10 de `docs/ops/GESTION_DE_CAMBIOS.md`).

**Fecha:** 2026-12-27. **Rama:** `registro-gestor-85` (solo documentos). **Quién:** el chat que hace de gestor estos días, sin agentes. **Estado:** pieza
de **datos**, guardada en producción ese día a las 17:54 con el «Si» del founder. Sin código, sin migración y sin API de pago (OL-529).

## El pedido (founder, 27 de diciembre de 2026, textual)

- «En mi fin de semana, recomienda ir a una Expo en un lugar que cierra sábado y domingo». La regla se corrigió en OL-552; faltaban los horarios.
- «Ok si. Completa información de ficha de lugares»
- «Si», a «¿Guardo en producción las 31 fichas, los 10 créditos de foto y los cambios de las 11 exposiciones, tal como salen en la lista?», con la lista
  completa a la vista: cada ficha con lo que cambia y el enlace a su fuente.

## Qué pasaba

Las cargas de exposiciones escribían el horario como una frase dentro del texto y no en su tabla. La app no puede leer esa frase, así que las 61
exposiciones abiertas en Ciudad de México (54) y Oaxaca (7) decían «Horario por confirmar» y ninguna regla sabía si el lugar abre el fin de semana.

## Qué se guardó

31 fichas: los 30 lugares de esas dos ciudades con exposiciones abiertas y Fábrica La Aurora, de San Miguel de Allende.

| Qué | Cuántas | Cuáles |
|---|---|---|
| Horario | 28 | Todas menos Casa Jaime Sabines, Centro Nacional de las Artes y Palacio Postal |
| Texto | 18 | 13 no tenían; 5 decían algo que ya no es así |
| Foto, con su crédito | 11 | Diez con licencia libre y una del sitio oficial de su institución |
| Enlaces | 25 | 8 llevaban a otra parte o ya no respondían |
| Dirección | 8 | |
| Tipo | 3 | Casa Jaime Sabines y Centro Nacional de las Artes son casas de cultura; Palacio Postal, museo |
| Punto en el mapa | 3 | Museo de Arte Moderno (estaba a 1,1 km), Bellas Artes (410 m) y Mural Diego Rivera (250 m) |

Además, **11 exposiciones**: 3 llevan su propio horario porque no es el del lugar, y a 8 se les quitó del texto una frase de horario que ya no coincidía.
Y **10 créditos de foto** que enseñaban la dirección de internet entera ahora dicen el autor y la licencia.

**De dónde sale cada dato:** los horarios, solo de páginas oficiales del lugar o de su institución. Los textos, con palabras propias. Las fotos, nunca de
prensa. Lo que dos fuentes oficiales contradicen no se guardó.

## Cómo se guardó

- Ensayo antes, en una base local con las 139 migraciones: 130 comprobaciones, 0 fallas. Se niega entero si alguien editó una ficha desde que se preparó la
  lista, no deja nada a medias, no crea avisos y se puede deshacer.
- Respaldo de las filas fuera del repositorio, 11 fotos y una sola transacción. Las fotos se rehicieron a la norma de la app (1600 px, calidad 85), con el
  mismo encuadre que vio el founder.
- Guardar una ficha de lugar, su horario o el texto de un evento no avisa a nadie; cambiar inicio, fin, zona o sitio de un evento, sí.

## Comprobado después, en el sitio real

- Campo por campo contra lo aprobado: 93 campos en 38 lugares, 40 franjas de horario, 3 horarios propios y 8 textos; 0 diferencias. Ningún aviso creado.
- 53 pantallas a 390 × 844, sin cuenta y sin escribir nada: las 31 fichas, las 11 exposiciones, los 9 créditos de otros lugares, y los Inicios de Ciudad de
  México y Oaxaca. Las fotos cargan, las direcciones y los textos son los nuevos y nada se sale de la pantalla. «Horario por confirmar» queda en una sola:
  la de Casa Jaime Sabines.
- Capturas miradas una por una ([capturas-587](../../../rediseno/capturas-587)): `01` la ficha de Bellas Artes con foto, crédito y sus dos exposiciones con
  hora; `02` el punto del Museo de Arte Moderno sobre el museo; `03` Inicio de Ciudad de México, con lo que se explica abajo.

## Lo que no salió como se había dicho

Al founder se le dijo que ese domingo «Tu fin de semana» dejaría de salir en Ciudad de México: sin la exposición del Centro Nacional de las Artes, que abre
de lunes a viernes, quedan dos planes y hacen falta tres. Siguió saliendo, con uno: la de Casa Jaime Sabines, la única sin horario.

**Por qué:** los tres se eligen con una copia de la agenda del jueves a las 7 pm, que el sitio guarda hasta cuatro días y renueva con cada «Voy» o cada evento
editado desde la app. Lo que se guarda directo en la base no la renueva. El bloque quitaba bien lo que ya cerró, pero no volvía a elegir. Se va solo a
medianoche, y el jueves 31 elige con los horarios nuevos. El aviso del jueves no usa esa copia. Queda anotado como OL-554.

## Lo que no se guardó

- **Casa Jaime Sabines:** su horario (las fuentes se contradicen) y su foto (ninguna con licencia libre).
- **Centro Nacional de las Artes:** solo publica el de su taquilla y el de su biblioteca. **Palacio Postal:** las fuentes se contradicen. Las exposiciones que
  tienen ahora sí llevan el suyo.

## Para la siguiente carga

- El horario va siempre en su tabla: el del lugar y, si la exposición tiene otro, el suyo. Nunca en el texto.
- Las fotos, a la norma de la app antes de subirlas.
- Entre el jueves a las 7 pm y el domingo, después de guardar directo en la base hay que mirar «Tu fin de semana»: puede seguir con la copia anterior.
- **Lo que queda:** de los 96 lugares con eventos próximos, faltan 65 (Ciudad de México 34, San Luis Potosí 19, San Miguel de Allende 10, Oaxaca 2): 50 sin
  horario, 37 sin texto y 33 sin foto.
