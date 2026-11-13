using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CuidarDeQuemCuida.Api.Assistant;

public sealed record ChatReply(ChatMessage? UserMessage, ChatMessage? AssistantMessage, LlmError? Error, bool Crisis);

public sealed class ChatService(AppDbContext db, LlmClient llm, LocalClock clock, IOptionsMonitor<LlmOptions> options)
{
    /// <summary>
    /// Envia a mensagem ao serviço de IA com o histórico recente e guarda a pergunta e a resposta.
    /// Se o serviço falhar, não guarda nada: a app mantém o texto para a pessoa tentar outra vez.
    /// </summary>
    public async Task<ChatReply> ReplyAsync(User user, string text, bool viaVoice, CancellationToken ct)
    {
        var crisis = CrisisDetector.IsCrisis(text);

        var history = await db.ChatMessages
            .Where(m => m.UserId == user.Id)
            .OrderByDescending(m => m.CreatedAtUtc)
            .ThenByDescending(m => m.Id)
            .Take(options.CurrentValue.HistoryMessages)
            .ToListAsync(ct);
        history.Reverse();

        var lastRecord = await db.EmotionalRecords
            .Where(r => r.UserId == user.Id)
            .OrderByDescending(r => r.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        var messages = new List<LlmMessage> { new("system", AssistantPrompt.Build(user, lastRecord, clock, crisis)) };
        messages.AddRange(history.Select(m => new LlmMessage(m.Role == ChatRole.User ? "user" : "assistant", m.Content)));
        messages.Add(new LlmMessage("user", text));

        var result = await llm.CompleteAsync(messages, ct);
        if (!result.Ok) return new ChatReply(null, null, result.Error, crisis);

        var (content, suggestionId) = SuggestionCatalog.Extract(result.Text!);
        if (crisis) suggestionId = null;
        if (content.Length == 0)
        {
            content = "Estou aqui contigo. Queres contar-me um pouco mais sobre como te sentes?";
        }

        var now = clock.UtcNow;
        var userMessage = new ChatMessage
        {
            UserId = user.Id,
            Role = ChatRole.User,
            Content = text,
            ViaVoice = viaVoice,
            CrisisDetected = crisis,
            CreatedAtUtc = now,
        };
        var assistantMessage = new ChatMessage
        {
            UserId = user.Id,
            Role = ChatRole.Assistant,
            Content = content.Length > 4000 ? content[..4000] : content,
            SuggestionId = suggestionId,
            CrisisDetected = crisis,
            CreatedAtUtc = now.AddMilliseconds(1),
        };

        db.ChatMessages.Add(userMessage);
        db.ChatMessages.Add(assistantMessage);
        await db.SaveChangesAsync(ct);

        return new ChatReply(userMessage, assistantMessage, null, crisis);
    }

    public static ChatMessageDto ToDto(ChatMessage m) => new(
        m.Id,
        m.Role == ChatRole.User ? "user" : "assistant",
        m.Content,
        SuggestionCatalog.Find(m.SuggestionId),
        m.CrisisDetected,
        m.ViaVoice,
        LocalClock.AsUtc(m.CreatedAtUtc));
}
