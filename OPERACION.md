# Gasolineras Baratas Hoy: guía del dueño

Web: https://gasolinerasbaratas-2dg.pages.dev · Código: https://github.com/GuillermoPes/gasolineras-baratas · Canal: https://t.me/gasolinerasbaratashoy

## Qué hace solo (workflow `daily`, cron en UTC)
- **05:15 UTC (06:15/07:15 Madrid)**: pasa los tests, descarga el feed de MITECO (~12 MB, ~11.400 estaciones), actualiza `data/historico.json` (medias diarias nacionales y por provincia), genera ~15.000 ficheros (páginas, JSON por celda de 0,5° y vendor), despliega en Cloudflare Pages, publica el post diario en Telegram (una vez por día de datos, `data/state.json`), avisa a IndexNow (solo portada, nacionales y provincias) y hace commit de `data/`.
- **13:15 UTC**: lo mismo pero sin Telegram ni IndexNow (precios de mediodía).
- Lanzar a mano: `gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas` (no duplica el post). Solo desplegar, sin Telegram ni IndexNow: añade `-f post=false`.
- Límite de Cloudflare Pages Free: 20.000 ficheros. El build falla si se supera y omite páginas de estación de municipios pequeños a partir de 19.000.

## Activar Amazon (afiliados)
```
gh secret set AMAZON_TAG --repo GuillermoPes/gasolineras-baratas   # pega tu tag (p. ej. tuid-21) + Enter
gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas
```
Aparece el bloque «Para tu coche» (6 búsquedas de amazon.es con tu tag, sin precios ni imágenes) en portada, provincias, municipios y estaciones, con el texto de afiliado en el pie.

## Activar AdSense
AdSense exige **dominio propio** (unos 10 €/año; no admite `*.pages.dev`) y su aprobación. Pasos: comprar el dominio, añadirlo como custom domain en Pages, cambiar el secret `SITE_URL`, dar de alta el sitio en AdSense y, al aprobarlo:
```
gh secret set ADSENSE_CLIENT --repo GuillermoPes/gasolineras-baratas   # ca-pub-XXXXXXXXXXXXXXXX
gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas
```
Se añaden el script, 2 huecos por página con la altura reservada y `/ads.txt`. Opcional: secret `ADSENSE_SLOT` (id numérico del bloque) para los huecos manuales. Sin `ADSENSE_CLIENT`, no hay anuncios.
**Importante:** en el EEE AdSense exige el CMP certificado de Google (mensaje de consentimiento): se configura en la consola de AdSense (Privacidad y mensajes), no en este repo. Sin él no se sirven anuncios a usuarios del EEE.

## Mapas
MapLibre GL JS 6.21.0 va como vendor en `vendor/maplibre-gl-6.21.0/` (licencia en `LICENSES.md`) y el build lo copia a `dist/`. Teselas vectoriales de OpenFreeMap (estilo `liberty`), sin clave; su web confirma que el uso comercial está permitido y la atribución sale en el mapa. Para actualizar MapLibre: copia los 3 ficheros de `dist/` del paquete npm, cambia el directorio y `ML_DIR` en `src/site/templates.mjs`.

## Calidad de datos
Venta restringida (`Tipo Venta` = R) y precios < 75 % de la mediana provincial del combustible (mín. 5 precios) no entran en rankings, medias ni «la más barata»; se muestran con etiqueta. Umbrales en `src/lib.mjs`.

## Search Console
La variable de Actions `GSC_VERIFICATION` (no secreta) se inserta como `<meta name="google-site-verification">` en la portada.

## Datos y atribución
Fuente: MITECO, Geoportal de Gasolineras (reutilización citando la fuente y conservando la fecha de actualización; sin sugerir patrocinio oficial). El pie lo cumple. Los snapshots crudos no se guardan en git.

## Pendiente de ti
Rellenar `OWNER_NAME` y `OWNER_EMAIL` (secrets opcionales) para identificar al titular en el aviso legal (LSSI).
Secrets: `SITE_URL`, `ADSENSE_SLOT` (opc.), `CLOUDFLARE_API_TOKEN` (solo Pages:Edit), `CLOUDFLARE_ACCOUNT_ID`, `INDEXNOW_KEY`, `TELEGRAM_*`, `AMAZON_TAG`, `ADSENSE_CLIENT`.
