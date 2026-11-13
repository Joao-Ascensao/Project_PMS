namespace CuidarDeQuemCuida.Api.Infrastructure;

/// <summary>
/// Hora atual e conversões para o fuso horário da app (por defeito Europe/Lisbon).
/// Na base de dados as datas ficam sempre em UTC; os "dias" do dashboard são dias locais.
/// </summary>
public sealed class LocalClock(IConfiguration configuration)
{
    public TimeZoneInfo Zone { get; } =
        TimeZoneInfo.FindSystemTimeZoneById(configuration["App:TimeZone"] ?? "Europe/Lisbon");

    public DateTime UtcNow => DateTime.UtcNow;

    public DateTime LocalNow => TimeZoneInfo.ConvertTimeFromUtc(UtcNow, Zone);

    public DateOnly Today => DateOnly.FromDateTime(LocalNow);

    public DateOnly ToLocalDate(DateTime utc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(AsUtc(utc), Zone));

    public DateTime StartOfLocalDayUtc(DateOnly day) =>
        TimeZoneInfo.ConvertTimeToUtc(day.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), Zone);

    /// <summary>O SQLite devolve as datas sem "Kind"; marcamo-las como UTC antes de as enviar à app.</summary>
    public static DateTime AsUtc(DateTime value) =>
        value.Kind == DateTimeKind.Utc ? value : DateTime.SpecifyKind(value, DateTimeKind.Utc);
}
