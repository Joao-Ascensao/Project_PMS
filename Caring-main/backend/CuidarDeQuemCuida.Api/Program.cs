using System.Text.Json;
using System.Text.Json.Serialization;
using CuidarDeQuemCuida.Api.Assistant;
using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Endpoints;
using CuidarDeQuemCuida.Api.Infrastructure;
using CuidarDeQuemCuida.Api.Wellbeing;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Base de dados SQLite (ficheiro local, sem serviços externos).
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Default") ?? "Data Source=cuidar.db"));

// Chaves que protegem os tokens. Ficam numa pasta para as sessões sobreviverem a reinícios do servidor.
builder.Services.AddDataProtection()
    .SetApplicationName("CuidarDeQuemCuida")
    .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(builder.Environment.ContentRootPath, "keys")));

// Autenticação por token (RNF4). Token de acesso de 1 hora, renovável durante 30 dias.
builder.Services.AddAuthentication(BearerTokenDefaults.AuthenticationScheme)
    .AddBearerToken(options =>
    {
        options.BearerTokenExpiration = TimeSpan.FromHours(1);
        options.RefreshTokenExpiration = TimeSpan.FromDays(30);
    });
builder.Services.AddAuthorization();
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();

builder.Services.AddSingleton<LocalClock>();
builder.Services.AddScoped<DashboardService>();
builder.Services.Configure<LlmOptions>(builder.Configuration.GetSection(LlmOptions.Section));
builder.Services.AddHttpClient<LlmClient>();
builder.Services.AddScoped<ChatService>();

builder.Services.AddRateLimiter(RateLimits.Configure);
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

// Só para abrir a app no browser (npm run web) durante o desenvolvimento. A app no telemóvel não precisa.
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// Cria a base de dados na primeira execução.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreatedAsync();
}

app.UseExceptionHandler();
app.UseStatusCodePages();
if (app.Environment.IsDevelopment()) app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/", () => Results.Text("API do Cuidar de Quem Cuida. Estado em /api/health."));
app.MapGet("/api/health", (LlmClient llm) =>
    TypedResults.Ok(new HealthResponse("ok", llm.IsConfigured, llm.ProviderName)));

app.MapAuthEndpoints();
app.MapWellbeingEndpoints();
app.MapChatEndpoints();

app.Run();
