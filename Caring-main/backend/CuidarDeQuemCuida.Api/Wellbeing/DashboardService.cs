using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace CuidarDeQuemCuida.Api.Wellbeing;

/// <summary>Evolução do humor e do stress (RF6), agregada por dia local.</summary>
public sealed class DashboardService(AppDbContext db, LocalClock clock)
{
    public const string Week = "week";
    public const string Month = "month";

    public async Task<DashboardResponse> GetAsync(int userId, string period, CancellationToken ct)
    {
        var length = period == Month ? 30 : 7;
        var today = clock.Today;
        var from = today.AddDays(-(length - 1));
        var fromUtc = clock.StartOfLocalDayUtc(from);

        var records = await db.EmotionalRecords
            .Where(r => r.UserId == userId && r.CreatedAtUtc >= fromUtc)
            .Select(r => new { r.Mood, r.Stress, r.CreatedAtUtc })
            .ToListAsync(ct);

        // Vários registos no mesmo dia contam pela média desse dia.
        var byDay = records
            .GroupBy(r => clock.ToLocalDate(r.CreatedAtUtc))
            .ToDictionary(
                g => g.Key,
                g => (Mood: g.Average(x => x.Mood), Stress: g.Average(x => x.Stress), Count: g.Count()));

        var days = new List<DashboardDay>(length);
        for (var day = from; day <= today; day = day.AddDays(1))
        {
            days.Add(byDay.TryGetValue(day, out var v)
                ? new DashboardDay(day, Round(v.Mood), Round(v.Stress), v.Count)
                : new DashboardDay(day, null, null, 0));
        }

        var withData = days.Where(d => d.Count > 0).ToList();
        double? moodAverage = withData.Count > 0 ? Round(withData.Average(d => d.Mood!.Value)) : null;
        double? stressAverage = withData.Count > 0 ? Round(withData.Average(d => d.Stress!.Value)) : null;

        // Dia de maior exaustão: stress alto ou humor baixo, com a maior diferença entre os dois.
        var hardest = withData
            .Where(d => d.Stress >= 4 || d.Mood <= 2)
            .OrderByDescending(d => d.Stress!.Value - d.Mood!.Value)
            .ThenByDescending(d => d.Stress)
            .ThenByDescending(d => d.Date)
            .Select(d => new HardestDay(d.Date, d.Mood!.Value, d.Stress!.Value))
            .FirstOrDefault();

        return new DashboardResponse(
            length == 30 ? Month : Week, from, today, days, moodAverage, stressAverage, records.Count, hardest);
    }

    private static double Round(double value) => Math.Round(value, 1, MidpointRounding.AwayFromZero);
}
