# Historial de versiones

La versión actual aparece arriba, junto al nombre de la app.

## V0.03
- Casilla «Cuenta de prueba» al dar de alta o editar un residente: sus registros no cuentan en el resumen, el gráfico ni el CSV. Se marca con la etiqueta «Prueba» en Residentes y Registros.
- «EMG de fibra única» y «Estimulación repetitiva» se agrupan como «Estudio de placa», también en los registros anteriores.
- Requiere ejecutar `supabase/v0.03.sql` en Supabase una vez.

## V0.02
- Botón de tema en la barra superior: automático (sigue el ajuste del dispositivo), claro u oscuro. Se recuerda en cada dispositivo.
- La versión de la app se muestra en la parte superior.
- En móvil, las cuatro pestañas de la tutora caben sin desplazarse.

## V0.01
- Primera versión publicada: registro de pruebas por residente, estadísticas semanales, mensuales y por curso, exportación a CSV, gestión de residentes y del catálogo de pruebas.
- Cuentas con correo y contraseña en Supabase; cada residente solo ve sus registros.
- Cambio automático de año de residencia cada 1 de junio.
