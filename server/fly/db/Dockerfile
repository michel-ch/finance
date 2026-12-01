# Fly.io image for the database app: Postgres 16 from Alpine, nothing else.
# Build context is server/fly/db (deploy with `fly deploy server/fly/db`).
FROM alpine:3.24
# upgrade: take the fixes published since the base image was built.
RUN apk upgrade --no-cache && apk add --no-cache postgresql16 su-exec
ENV PGDATA=/data/pgdata
COPY --chmod=755 start.sh /start.sh
EXPOSE 5432
# Starts as root only to prepare the volume, then becomes postgres (start.sh).
CMD ["/start.sh"]
