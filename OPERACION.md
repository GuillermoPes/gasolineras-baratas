# Gasolineras Baratas Hoy: guía del dueño

Web: https://gasolinerasbaratas-2dg.pages.dev · Código: https://github.com/GuillermoPes/gasolineras-baratas · Canal: https://t.me/gasolinerasbaratashoy

## Qué hace solo (workflow `daily`, cron en UTC)
- **05:15 UTC (06:15/07:15 Madrid)**: pasa los tests, descarga el feed de MITECO (~12 MB, ~11.400 estaciones), actualiza `data/historico.json` (medias diarias nacionales y por provincia), genera ~14.700 páginas, despliega en Cloudflare Pages, publica el post diario en Telegram (una vez por día de datos, `data/state.json`), avisa a IndexNow (solo portada, nacionales y provincias) y hace commit de `data/`.
- **13:15 UTC**: lo mismo pero sin Telegram ni IndexNow (precios de mediodía).
- Lanzar a mano: `gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas` (no duplica el post).
- Límite de Cloudflare Pages Free: 20.000 ficheros. El build falla si se supera y omite páginas de estación de municipios pequeños a partir de 19.000.

## Activar Amazon (afiliados)
```
gh secret set AMAZON_TAG --repo GuillermoPes/gasolineras-baratas   # pega tu tag (p. ej. tuid-21) + Enter
gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas
```
Aparece la caja «Ahorra combustible» en municipios y estaciones y el texto de afiliado en el pie.

## Activar AdSense
AdSense exige **dominio propio** (unos 10 €/año; no admite `*.pages.dev`) y su aprobación. Pasos: comprar el dominio, añadirlo como custom domain en Pages, cambiar el secret `SITE_URL`, dar de alta el sitio en AdSense y, al aprobarlo:
```
gh secret set ADSENSE_CLIENT --repo GuillermoPes/gasolineras-baratas   # ca-pub-XXXXXXXXXXXXXXXX
gh workflow run daily.yml --repo GuillermoPes/gasolineras-baratas
```
Se añaden el script, 2 anuncios por página y `/ads.txt`. Sin el secret, no hay anuncios.

## Datos y atribución
Fuente: MITECO, Geoportal de Gasolineras (reutilización citando la fuente y conservando la fecha de actualización; sin sugerir patrocinio oficial). El pie lo cumple. Los snapshots crudos no se guardan en git.

## Pendiente de ti
Rellenar `OWNER_NAME` y `OWNER_EMAIL` (secrets opcionales) para identificar al titular en el aviso legal (LSSI).
Secrets: `SITE_URL`, `CLOUDFLARE_API_TOKEN` (solo Pages:Edit), `CLOUDFLARE_ACCOUNT_ID`, `INDEXNOW_KEY`, `TELEGRAM_*`, `AMAZON_TAG`, `ADSENSE_CLIENT`.
