using System.Security.Claims;
using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Infrastructure;
using CuidarDeQuemCuida.Api.Wellbeing;
using Microsoft.EntityFrameworkCore;

namespace CuidarDeQuemCuida.Api.Endpoints;

/// <summary>
/// RF3 (registo emocional) e RF6 (evolução). Cada utilizador só vê os seus registos (RNF5):
/// todas as consultas filtram pelo id que vem do token.
/// </summary>
public static class WellbeingEndpoints
{
    public static void MapWellbeingEndpoints(this IEndpointRouteBuilder app)
    {
        var records = app.MapGroup("/api/records").WithTags("Registo emocional").RequireAuthorization();
        records.MapPost("/", CreateRecord);
        records.MapGet("/", ListRecords);

        app.MapGet("/api/dashboard", GetDashboard).WithTags("Evolução").RequireAuthorization();
    }

    private static async Task<IResult> CreateRecord(
        CreateRecordRequest request, ClaimsPrincipal principal, AppDbContext db, LocalClock clock, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (request.Mood is < 1 or > 5) errors["mood"] = ["Escolhe o teu humor, de 1 a 5."];
        if (request.Stress is < 1 or > 5) errors["stress"] = ["Escolhe o teu nível de stress, de 1 a 5."];
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors, title: "Falta escolher uma opção.");

        var record = new EmotionalRecord
        {
            UserId = principal.GetUserId(),
            Mood = request.Mood,
            Stress = request.Stress,
            CreatedAtUtc = clock.UtcNow,
        };
        db.EmotionalRecords.Add(record);
        await db.SaveChangesAsync(ct);

        return TypedResults.Created($"/api/records/{record.Id}", ToDto(record));
    }

    private static async Task<IResult> ListRecords(
        ClaimsPrincipal principal, AppDbContext db, LocalClock clock, int? days, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        var count = Math.Clamp(days ?? 30, 1, 365);
        var fromUtc = clock.StartOfLocalDayUtc(clock.Today.AddDays(-(count - 1)));

        var list = await db.EmotionalRecords
            .Where(r => r.UserId == userId && r.CreatedAtUtc >= fromUtc)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);

        return TypedResults.Ok(list.Select(ToDto).ToList());
    }

    private static async Task<IResult> GetDashboard(
        ClaimsPrincipal principal, DashboardService dashboard, string? period, CancellationToken ct)
    {
        var normalized = period?.ToLowerInvariant() switch
        {
            null or "" or DashboardService.Week or "semana" => DashboardService.Week,
            DashboardService.Month or "mes" or "mês" => DashboardService.Month,
            _ => null,
        };

        if (normalized is null)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]> { ["period"] = ["Usa period=week ou period=month."] },
                title: "Período desconhecido.");
        }

        return TypedResults.Ok(await dashboard.GetAsync(principal.GetUserId(), normalized, ct));
    }

    private static RecordDto ToDto(EmotionalRecord r) => new(r.Id, r.Mood, r.Stress, LocalClock.AsUtc(r.CreatedAtUtc));
}
