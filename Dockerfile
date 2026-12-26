FROM node:22-alpine
WORKDIR /app
COPY campus_host.cjs campus_mobile.html ./
ENV PORT=8080 DATA_DIR=/data
RUN mkdir /data && chown node /data
USER node
EXPOSE 8080
CMD ["node","campus_host.cjs"]
