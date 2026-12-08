namespace CuidarDeQuemCuida.Api.Domain;

public enum ChatRole
{
    User,
    Assistant,
    ContextReset,
}

public class ChatMessage
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public ChatRole Role { get; set; }

    public required string Content { get; set; }

    /// <summary>Id de uma sugestão de descompressão (ver <c>SuggestionCatalog</c>), quando o assistente propõe uma.</summary>
    public string? SuggestionId { get; set; }

    /// <summary>A mensagem do utilizador foi ditada por voz.</summary>
    public bool ViaVoice { get; set; }

    /// <summary>A mensagem do utilizador tinha sinais de crise; a app mostra os contactos de ajuda.</summary>
    public bool CrisisDetected { get; set; }

    public DateTime CreatedAtUtc { get; set; }

    public static ChatMessage CreateContextReset(int userId, DateTime now) => new()
    {
        UserId = userId,
        Role = ChatRole.ContextReset,
        Content = string.Empty,
        CreatedAtUtc = now,
    };
}
