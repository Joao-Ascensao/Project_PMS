namespace CuidarDeQuemCuida.Api.Infrastructure;

/// <summary>Datas por extenso em português, sem depender da cultura instalada no servidor.</summary>
public static class PtDates
{
    private static readonly string[] Months =
    [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
    ];

    private static readonly string[] Weekdays =
    [
        "domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado",
    ];

    public static string Long(DateOnly date) =>
        $"{Weekdays[(int)date.DayOfWeek]}, {date.Day} de {Months[date.Month - 1]} de {date.Year}";

    public static string Short(DateOnly date) => $"{date.Day} de {Months[date.Month - 1]}";
}
