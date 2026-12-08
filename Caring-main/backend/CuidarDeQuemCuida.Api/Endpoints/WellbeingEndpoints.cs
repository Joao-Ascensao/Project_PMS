using System.Data;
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
        records.MapGet("/today", GetTodayRecord);
        records.MapPut("/{id:int}", UpdateRecord);

        app.MapGet("/api/dashboard", GetDashboard).WithTags("Evolução").RequireAuthorization();
    }

    private static async Task<IResult> CreateRecord(
        SaveRecordRequest request, ClaimsPrincipal principal, AppDbContext db, LocalClock clock, CancellationToken ct)
    {
        if (ValidateRecord(request) is { } validationError) return validationError;

        // No SQLite, esta transação reserva a escrita antes de verificar se o dia já tem um registo.
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var userId = principal.GetUserId();
        var now = clock.UtcNow;
        var date = clock.ToLocalDate(now);
        if (await RecordsForDay(db, userId, clock, date).AnyAsync(ct))
        {
            return TypedResults.Problem(
                title: "Já fizeste o teu registo de hoje.",
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?> { ["code"] = "daily_record_exists" });
        }

        var record = new EmotionalRecord
        {
            UserId = userId,
            Mood = request.Mood,
            Stress = request.Stress,
            CreatedAtUtc = now,
        };
        db.EmotionalRecords.Add(record);
        db.ChatMessages.Add(ChatMessage.CreateContextReset(userId, now));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return TypedResults.Created($"/api/records/{record.Id}", ToDto(record));
    }

    private static async Task<IResult> GetTodayRecord(
        ClaimsPrincipal principal, AppDbContext db, LocalClock clock, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        var date = clock.Today;
        var record = await LatestRecordForDay(db, principal.GetUserId(), clock, date, ct);
        return TypedResults.Ok(new TodayRecordResponse(date, record is null ? null : ToDto(record)));
    }

    private static async Task<IResult> UpdateRecord(
        int id, SaveRecordRequest request, ClaimsPrincipal principal, AppDbContext db, LocalClock clock, CancellationToken ct)
    {
        if (ValidateRecord(request) is { } validationError) return validationError;

        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var record = await LatestRecordForDay(db, principal.GetUserId(), clock, clock.Today, ct);
        if (record is null || record.Id != id)
        {
            return TypedResults.Problem(
                title: "Só podes alterar o teu registo do dia.",
                statusCode: StatusCodes.Status404NotFound,
                extensions: new Dictionary<string, object?> { ["code"] = "record_not_today" });
        }

        if (record.Mood != request.Mood || record.Stress != request.Stress)
        {
            record.Mood = request.Mood;
            record.Stress = request.Stress;
            db.ChatMessages.Add(ChatMessage.CreateContextReset(record.UserId, clock.UtcNow));
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
        return TypedResults.Ok(ToDto(record));
    }

    private static IQueryable<EmotionalRecord> RecordsForDay(AppDbContext db, int userId, LocalClock clock, DateOnly date)
    {
        var startUtc = clock.StartOfLocalDayUtc(date);
        var endUtc = clock.StartOfLocalDayUtc(date.AddDays(1));
        return db.EmotionalRecords.Where(r => r.UserId == userId && r.CreatedAtUtc >= startUtc && r.CreatedAtUtc < endUtc);
    }

    // Nas bases de dados que já tinham vários registos do mesmo dia, o mais recente é o que pode ser corrigido.
    private static Task<EmotionalRecord?> LatestRecordForDay(
        AppDbContext db, int userId, LocalClock clock, DateOnly date, CancellationToken ct) =>
        RecordsForDay(db, userId, clock, date)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ThenByDescending(r => r.Id)
            .FirstOrDefaultAsync(ct);

    private static IResult? ValidateRecord(SaveRecordRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        if (request.Mood is < 1 or > 5) errors["mood"] = ["Escolhe o teu humor, de 1 a 5."];
        if (request.Stress is < 1 or > 5) errors["stress"] = ["Escolhe o teu nível de stress, de 1 a 5."];
        return errors.Count > 0 ? TypedResults.ValidationProblem(errors, title: "Falta escolher uma opção.") : null;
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
