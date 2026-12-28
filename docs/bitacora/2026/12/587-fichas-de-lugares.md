# 587 · OL-553 · Fichas de lugares completas: los que tienen eventos próximos en las cuatro ciudades, en dos listas

**Versión pública; el completo (páginas leídas, fotos candidatas, la lista ficha por ficha y los guiones) está en
`~/Proyectos/somosnosotros/privado/investigaciones/fichas-lugares-2026-12-27/` y `…/fichas-lugares-tanda-2-2026-12-27/`** (regla 10 de `docs/ops/GESTION_DE_CAMBIOS.md`).

**Fecha:** 2026-12-27. **Rama:** `registro-gestor-85` (solo documentos). **Quién:** el chat que hace de gestor estos días, sin agentes. **Estado:** pieza
de **datos**, guardada en producción ese día en dos listas, a las 17:54 y a las 20:49, cada una con el «Si» del founder. Sin código, sin migración y sin API
de pago (OL-529). La segunda está al final.

## El pedido (founder, 27 de diciembre de 2026, textual)

- «En mi fin de semana, recomienda ir a una Expo en un lugar que cierra sábado y domingo». La regla se corrigió en OL-552; faltaban los horarios.
- «Ok si. Completa información de ficha de lugares»
- «Si», a «¿Guardo en producción las 31 fichas, los 10 créditos de foto y los cambios de las 11 exposiciones, tal como salen en la lista?», con la lista
  completa a la vista: cada ficha con lo que cambia y el enlace a su fuente.

## Qué pasaba

Las cargas de exposiciones escribían el horario como una frase dentro del texto y no en su tabla. La app no puede leer esa frase, así que las 61
exposiciones abiertas en Ciudad de México (54) y Oaxaca (7) decían «Horario por confirmar» y ninguna regla sabía si el lugar abre el fin de semana.

## Qué se guardó en la primera lista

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
- Guardar una ficha de lugar, su horario o el texto de un evento no avisa a nadie. Cambiar desde la app el inicio, el fin, la zona o el sitio de un evento, sí;
  el mismo arreglo hecho directo en la base, no.

## Comprobado después, en el sitio real

- Campo por campo contra lo aprobado: 93 campos en 38 lugares, 40 franjas de horario, 3 horarios propios y 8 textos; 0 diferencias. Ningún aviso creado.
- 53 pantallas a 390 × 844, sin cuenta y sin escribir nada: las 31 fichas, las 11 exposiciones, los 9 créditos de otros lugares, y los Inicios de Ciudad de
  México y Oaxaca. Las fotos cargan, las direcciones y los textos son los nuevos y nada se sale de la pantalla. «Horario por confirmar» queda en una sola:
  la de Casa Jaime Sabines.
- Capturas miradas una por una ([capturas-587](../../../rediseno/capturas-587)), las tres primeras: `01` la ficha de Bellas Artes con foto, crédito y sus dos exposiciones con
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
- **Lo que quedaba:** de los 96 lugares con eventos próximos, faltaban 65 (Ciudad de México 34, San Luis Potosí 19, San Miguel de Allende 10, Oaxaca 2): 50
  sin horario, 37 sin texto y 33 sin foto. Es la segunda lista.

## La segunda lista (27 de diciembre, noche)

El founder dijo «Si» dos veces: a «¿Preparo las fichas de esos 65 lugares y te enseño la lista antes de guardar nada?» y, con la lista completa a la vista, a
«¿Guardo en producción las 47 fichas, los créditos de las 46 fotos y los arreglos de los 7 eventos?».

Al empezar ya eran 67 lugares: 47 llevan cambios, 9 solo necesitaban decir de quién es su foto, 3 ya estaban bien, 7 no tienen información publicada y uno lo
dio de alta otra persona, así que no se toca. Las 47: Ciudad de México 29, San Luis Potosí 8, San Miguel de Allende 8 y Oaxaca 2.

| Qué | Cuántas | Cuáles |
|---|---|---|
| Texto | 38 | 30 no tenían; 8 se rehicieron |
| Enlaces | 30 | 8 no llevaban al lugar: a un festival, a una obra, a un concierto, a una página que ya no existe, a otra institución |
| Dirección | 12 | |
| Foto, con su crédito | 11 | 9 de Wikimedia Commons y 2 del sitio del propio lugar; la del Estadio GNP era de cuando se llamaba Foro Sol |
| Horario | 6 | 4 no tenían; 2 estaban mal: el Centro de Difusión Cultural Raúl Gamboa no abre en domingo y el Museo Leonora Carrington sí abre en lunes |
| Tipo | 6 | |
| Punto en el mapa | 5 | Paseo de la Reforma (2,9 km), Estadio GNP (530 m), Arena CDMX (350 m), Pepsi Center (250 m) y Sala Carlos Chávez (150 m) |
| Nombre | 2 | |

**46 fotos que ya estaban** dicen ahora de quién son y de dónde salieron: 17 del Sistema de Información Cultural, 16 de Wikimedia Commons y 13 de la página
oficial del lugar o de su institución.

**7 eventos:** «Valley Suns vs Capitanes» del martes 29 empieza a las 5:00 pm y no a las 8:00 (la Arena y su boletera dicen lo mismo; las otras nueve fechas del
equipo coinciden); «Daisies, Emilies and Lilies» cierra el 8 de febrero y no el 31 de enero; «LÚDICO», el 2 de mayo y no el 1 de febrero, y cuesta $25 cuando
decía «Gratis»; «Fotovisión 31» es de entrada libre, lleva su propio horario y ya no anuncia cinco exposiciones, porque quedan tres; «Crea Ando» y «Altares»
pierden una frase con un horario que no es el del museo, y la «Ofrenda musical por la paz» decía «los miércoles» y es en jueves.

**Ensayado y comprobado.** Antes, 549 comprobaciones en la base local, 0 fallas, y la comparación con producción sin una sola diferencia. Después, contra el
respaldo: los 185 datos y las 9 franjas de horario quedaron como se aprobó, no cambió nada más (salvo lo que la base calcula sola) y no se creó ningún aviso. En el
sitio real, 99 pantallas a 390 × 844, sin cuenta y sin escribir nada: las 47 fichas, los 7 eventos, los otros 41 lugares con crédito y el Inicio de las cuatro
ciudades. El mapa de Lugares ya trae el punto nuevo de la Arena CDMX. Dos quejas del guion eran del guion: esperaba «8 de feb» y la app escribe «lun 8 feb 2027».

Capturas miradas una por una: `04` el partido del 29 a las 5:00 pm, con la Arena en su sitio; `05` «LÚDICO» hasta el 2 de mayo y con su costo; `06` el horario
del Raúl Gamboa; `07` la hora cortada que se cuenta abajo.

**Lo que no se guardó:** el horario de los teatros y foros de conciertos, que solo publican el de su taquilla; el de las tres Utopías, Cent'Anni y Galería Casa
Diana, sin fuente segura; y el crédito de 20 fotos: de 19 no quedó anotado de dónde salieron y la del Museo de Arte Contemporáneo no es la de su registro.

**Para que lo decida el founder:** seis lugares parecen repetidos (La Maraka, Utopía Cen Tlalli, Colegio de San Ildefonso, Museo Casa Estudio Diego Rivera, Museo
Carrillo Gil y el MUAC, que está tres veces). No se juntó ni se ocultó ninguno. Y «Vuelo 908», en la Utopía Cen Tlalli Ocotepec: la cartelera oficial la pone el
1 de enero, como la app, pero su propio texto dice martes 1 de diciembre.

**Dos fallos de la app que se vieron de paso**, anotados como OL-555: la ficha de un lugar de tipo «Otro» no dice qué es, aunque el dato esté guardado, y en la
ficha de un lugar la hora de las actividades de un festival se corta («8:00–9:30 p») cuando la fecha lleva el año.

**El fin de semana del 1 al 3 de enero, calculado otra vez con lo guardado:** igual que antes. En Ciudad de México y en San Luis Potosí hay dos planes con motivo
para quien no sigue nada y hacen falta tres; basta destacar uno más en cada una antes del jueves 31 a las 7 pm.
