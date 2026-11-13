namespace CuidarDeQuemCuida.Api.Domain;

public class User
{
    public int Id { get; set; }

    public required string Name { get; set; }

    /// <summary>Guardado sempre em minúsculas, sem espaços nas pontas.</summary>
    public required string Email { get; set; }

    public required string PasswordHash { get; set; }

    public DateTime CreatedAtUtc { get; set; }

    /// <summary>Quando o utilizador aceitou o aviso de privacidade do assistente. Nulo = ainda não aceitou.</summary>
    public DateTime? ChatConsentAtUtc { get; set; }
}
