namespace CuidarDeQuemCuida.Api.Domain;

public class EmotionalRecord
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>1 = muito mau, 5 = muito bom.</summary>
    public int Mood { get; set; }

    /// <summary>1 = nenhum, 5 = muito.</summary>
    public int Stress { get; set; }

    public DateTime CreatedAtUtc { get; set; }
}
