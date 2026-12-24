# ビルドの context はリポジトリ直下（pom.xml が ../schema を取り込み、画面もビルドするため）
# 画面と JAR は CPU の種類によらないので、複数の種類のイメージを作るときも、ビルドは1回だけ行う
FROM --platform=$BUILDPLATFORM node:24.16.0-alpine AS web
WORKDIR /web

COPY vue-frontend/package.json vue-frontend/package-lock.json ./
# CI と同じく npm 12 で入れ、package.json の allowScripts に無いパッケージの install script を実行しない
RUN npm i -g npm@12 && npm ci

COPY vue-frontend/index.html vue-frontend/vite.config.ts vue-frontend/tsconfig.json ./
COPY vue-frontend/public ./public
COPY vue-frontend/src ./src
RUN npm run build

FROM --platform=$BUILDPLATFORM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app

COPY spring-backend/.mvn/ .mvn/
COPY spring-backend/mvnw spring-backend/pom.xml ./
RUN ./mvnw dependency:go-offline -B

COPY schema /schema
COPY spring-backend/src ./src
# 画面は JAR の static/ に入れ、バックエンドが配る
COPY --from=web /web/dist ./src/main/resources/static
RUN ./mvnw clean package -Dmaven.test.skip=true

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app

RUN addgroup -S app && adduser -S -G app app
COPY --from=build /app/target/*.jar app.jar

COPY LICENSE licenses/LICENSE
COPY vue-frontend/src/components/ui/LICENSE licenses/shadcn-vue.txt
COPY --from=web /web/dist/third-party-licenses.md licenses/frontend.md
COPY --from=build /app/target/licenses/THIRD-PARTY.txt licenses/backend.txt
COPY --from=build /app/target/classes/font-awesome/LICENSE.txt licenses/font-awesome.txt

# compose が、使うアンケートのフォルダと config.json を、この場所に渡す
ENV SURVEY_DIR=/app/survey \
    CONFIG_FILE=/app/config.json

USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
