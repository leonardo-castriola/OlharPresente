FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY ["OlharPresente.Domain/OlharPresente.Domain.csproj", "OlharPresente.Domain/"]
COPY ["OlharPresente.Application/OlharPresente.Application.csproj", "OlharPresente.Application/"]
COPY ["OlharPresente.Infrastructure/OlharPresente.Infrastructure.csproj", "OlharPresente.Infrastructure/"]
COPY ["OlharPresente.Api/OlharPresente.Api.csproj", "OlharPresente.Api/"]

RUN dotnet restore "OlharPresente.Api/OlharPresente.Api.csproj"

COPY OlharPresente.Domain/ OlharPresente.Domain/
COPY OlharPresente.Application/ OlharPresente.Application/
COPY OlharPresente.Infrastructure/ OlharPresente.Infrastructure/
COPY OlharPresente.Api/ OlharPresente.Api/

WORKDIR "/src/OlharPresente.Api"
RUN dotnet publish "OlharPresente.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
EXPOSE 8080

ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "OlharPresente.Api.dll"]
