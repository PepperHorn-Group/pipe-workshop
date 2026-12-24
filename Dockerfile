# Serves the page as it is; it needs no build step.
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY *.html *.css *.js *.txt *.xml favicon.svg apple-touch-icon.png /usr/share/nginx/html/
COPY img/ /usr/share/nginx/html/img/
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
